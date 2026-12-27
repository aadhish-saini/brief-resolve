'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { redirect, useRouter, useSearchParams } from 'next/navigation';
import { usesClerk } from '@/lib/auth/provider';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import { changePasswordWithReauth, updatePassword } from '@/lib/supabase/auth-service';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation/register';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';

type FlowMode = 'checking' | 'recovery' | 'change' | 'invalid-link';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const requestedMode = searchParams.get('mode'); // 'recovery' | 'change' | null
  const callbackError = searchParams.get('error');
  const callbackErrorDesc = searchParams.get('error_description');

  const [flowMode, setFlowMode] = useState<FlowMode>('checking');
  const [linkErrorMessage, setLinkErrorMessage] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;

    async function detectFlow() {
      // 1. Explicit error passed from /auth/callback on invalid or expired reset link
      if (callbackError) {
        if (active) {
          setLinkErrorMessage(
            callbackErrorDesc ||
              'This password reset link is invalid or has expired. Please request a new reset email.'
          );
          setFlowMode('invalid-link');
        }
        return;
      }

      // 2. Check URL hash tokens (Supabase implicit/hash recovery links)
      const hash = typeof window !== 'undefined' ? window.location.hash : '';
      const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
      const hashError = hashParams.get('error');
      const hashErrorDesc = hashParams.get('error_description');
      const hashType = hashParams.get('type');

      if (hashError) {
        if (active) {
          setLinkErrorMessage(
            hashErrorDesc ||
              'This password reset link is invalid or has expired. Please request a new reset email.'
          );
          setFlowMode('invalid-link');
        }
        return;
      }

      if (!isSupabaseConfigured()) {
        if (active) {
          setFlowMode(requestedMode === 'change' ? 'change' : 'recovery');
        }
        return;
      }

      const supabase = createSupabaseBrowserClient();

      // Listen for PASSWORD_RECOVERY event when Supabase processes hash tokens
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (event === 'PASSWORD_RECOVERY') {
          setUserEmail(session?.user?.email ?? null);
          setFlowMode('recovery');
        }
      });

      const isRecoveryHint = requestedMode === 'recovery' || hashType === 'recovery';

      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (!active) {
          subscription.unsubscribe();
          return;
        }

        if (isRecoveryHint) {
          if (error || !user) {
            setLinkErrorMessage(
              'Your password reset link is invalid or has expired. Please request a new reset link.'
            );
            setFlowMode('invalid-link');
          } else {
            setUserEmail(user.email ?? null);
            setFlowMode('recovery');
          }
          return () => subscription.unsubscribe();
        }

        if (requestedMode === 'change' || (user && !error)) {
          if (!user || error) {
            setLinkErrorMessage('Please sign in to change your account password.');
            setFlowMode('invalid-link');
          } else {
            setUserEmail(user.email ?? null);
            setFlowMode('change');
          }
          return () => subscription.unsubscribe();
        }

        // No session and not coming from a valid recovery link
        setLinkErrorMessage(
          'Open the password reset link sent to your email, or sign in to change your password from Settings.'
        );
        setFlowMode('invalid-link');
      } catch {
        if (active) {
          setLinkErrorMessage(
            'Unable to verify your reset link right now. Please request a new link and try again.'
          );
          setFlowMode('invalid-link');
        }
      }

      return () => {
        subscription.unsubscribe();
      };
    }

    let cleanupFn: (() => void) | undefined;
    void detectFlow().then((fn) => {
      if (typeof fn === 'function') cleanupFn = fn;
    });

    return () => {
      active = false;
      cleanupFn?.();
    };
  }, [requestedMode, callbackError, callbackErrorDesc]);

  async function resolveRedirectPath(): Promise<string> {
    if (!isSupabaseConfigured()) return '/client/dashboard';
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return '/?auth=login';

      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      const resolved = resolveAuthoritativeRole({
        profileRole: profile?.role,
        appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
        userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
        profileRowFound: Boolean(profile) && !error,
      });

      if (resolved.role) {
        return flowMode === 'change'
          ? resolved.role === 'developer'
            ? '/developer/settings'
            : '/client/settings'
          : getRoleHomePath(resolved.role);
      }
    } catch {
      // Fallback safely
    }
    return '/client/dashboard';
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;
    setFeedback(null);

    if (flowMode === 'change' && !currentPassword) {
      setFeedback({ tone: 'error', text: 'Please enter your current password.' });
      return;
    }

    if (!newPassword) {
      setFeedback({ tone: 'error', text: 'Please enter a new password.' });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setFeedback({
        tone: 'error',
        text: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    if (!confirmPassword) {
      setFeedback({ tone: 'error', text: 'Please confirm your new password.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({ tone: 'error', text: 'New password and confirmation do not match.' });
      return;
    }

    if (flowMode === 'change' && currentPassword === newPassword) {
      setFeedback({
        tone: 'error',
        text: 'Your new password must be different from your current password.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        flowMode === 'change'
          ? await changePasswordWithReauth(currentPassword, newPassword)
          : await updatePassword(newPassword);

      if (!result.ok) {
        const lower = (result.error ?? '').toLowerCase();
        // If someone manually opened ?mode=recovery without a real recovery token and
        // Supabase requires current_password verification, guide them to the change flow.
        if (flowMode === 'recovery' && lower.includes('current password')) {
          setFlowMode('change');
          setFeedback({
            tone: 'error',
            text: 'For security, please enter your current password below or request a fresh password reset email link.',
          });
          return;
        }

        setFeedback({
          tone: 'error',
          text: result.error ?? 'Could not update your password. Please try again.',
        });
        return;
      }

      setFeedback({
        tone: 'success',
        text:
          result.message ??
          (flowMode === 'change'
            ? 'Your password has been changed successfully.'
            : 'Your password has been updated. Redirecting...'),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      const destination = await resolveRedirectPath();
      window.setTimeout(() => {
        router.push(destination);
        router.refresh();
      }, 950);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#0B1426] flex items-center justify-center p-4">
      <div className="w-full max-w-[460px] rounded-[22px] bg-white dark:bg-[#111E38] border border-[#E2E8F0] dark:border-white/10 shadow-[0_24px_60px_rgba(23,43,77,0.08)] dark:shadow-none p-7 sm:p-9">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/icons/brief_resolve_logo.png"
            alt="BriefResolve"
            className="w-12 h-12 object-contain mb-4"
          />

          {flowMode === 'invalid-link' ? (
            <>
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#172B4D] dark:text-white">
                Reset link unavailable
              </h1>
              <p className="mt-1.5 text-[14px] text-[#64748B] dark:text-[#CBD5E1]">
                {linkErrorMessage}
              </p>
            </>
          ) : flowMode === 'change' ? (
            <>
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#172B4D] dark:text-white">
                Change your password
              </h1>
              <p className="mt-1.5 text-[14px] text-[#64748B] dark:text-[#CBD5E1]">
                Verify your current password and choose a new one for{' '}
                {userEmail ? <strong className="text-[#172B4D] dark:text-white">{userEmail}</strong> : 'your account'}.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#172B4D] dark:text-white">
                Set a new password
              </h1>
              <p className="mt-1.5 text-[14px] text-[#64748B] dark:text-[#CBD5E1]">
                Choose a strong password for your BriefResolve account.
              </p>
            </>
          )}
        </div>

        {flowMode === 'checking' ? (
          <div className="py-8 flex flex-col items-center gap-3 text-[13.5px] text-[#64748B] dark:text-[#CBD5E1]">
            <ButtonSpinner className="w-5 h-5 text-[#2563EB]" />
            <span>Verifying your session…</span>
          </div>
        ) : flowMode === 'invalid-link' ? (
          <div className="flex flex-col gap-3">
            <Link
              href="/?auth=forgot"
              className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Mail className="w-4 h-4" />
              Request New Reset Link
            </Link>
            <Link
              href="/?auth=login"
              className="w-full h-11 rounded-[10px] border border-[#CBD5E1] dark:border-white/15 bg-white dark:bg-white/5 hover:bg-[#F8FAFC] dark:hover:bg-white/10 text-[#172B4D] dark:text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <KeyRound className="w-4 h-4" />
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {flowMode === 'change' && (
              <div>
                <label
                  htmlFor="current-password"
                  className="block text-[13px] font-medium text-[#172B4D] dark:text-[#E2E8F0] mb-1.5"
                >
                  Current Password
                </label>
                <div className="relative">
                  <input
                    id="current-password"
                    type={showCurrent ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={isSubmitting}
                    placeholder="Enter your current password"
                    autoComplete="current-password"
                    className="w-full h-11 rounded-[10px] border border-[#CBD5E1] dark:border-white/15 bg-white dark:bg-[#0E1A30] pl-3.5 pr-10 text-[14px] text-[#172B4D] dark:text-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] dark:hover:text-white cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="new-password"
                className="block text-[13px] font-medium text-[#172B4D] dark:text-[#E2E8F0] mb-1.5"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isSubmitting}
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  autoComplete="new-password"
                  className="w-full h-11 rounded-[10px] border border-[#CBD5E1] dark:border-white/15 bg-white dark:bg-[#0E1A30] pl-3.5 pr-10 text-[14px] text-[#172B4D] dark:text-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] dark:hover:text-white cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-[13px] font-medium text-[#172B4D] dark:text-[#E2E8F0] mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirm-new-password"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Re-enter your new password"
                  autoComplete="new-password"
                  className="w-full h-11 rounded-[10px] border border-[#CBD5E1] dark:border-white/15 bg-white dark:bg-[#0E1A30] pl-3.5 pr-10 text-[14px] text-[#172B4D] dark:text-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={
                    showConfirm ? 'Hide confirm new password' : 'Show confirm new password'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] dark:hover:text-white cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {feedback && (
              <div
                role={feedback.tone === 'error' ? 'alert' : 'status'}
                className={`rounded-[10px] border px-3.5 py-2.5 text-[13px] flex items-start gap-2 ${
                  feedback.tone === 'error'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200'
                    : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
                }`}
              >
                {feedback.tone === 'error' ? (
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-65 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting && <ButtonSpinner className="w-4 h-4" />}
              <span>
                {isSubmitting
                  ? 'Updating Password...'
                  : flowMode === 'change'
                  ? 'Change Password'
                  : 'Update Password'}
              </span>
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-[13px] text-[#64748B] dark:text-[#94A3B8]">
          {flowMode === 'change' ? (
            <>
              Forgot your current password?{' '}
              <Link href="/?auth=forgot" className="text-[#2563EB] dark:text-[#60A5FA] font-medium hover:underline">
                Send reset link
              </Link>
            </>
          ) : (
            <>
              Remembered your password?{' '}
              <Link href="/?auth=login" className="text-[#2563EB] dark:text-[#60A5FA] font-medium hover:underline">
                Back to Sign In
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  if (usesClerk()) redirect('/account');
  return (
    <Suspense
      fallback={
        <main className="min-h-screen w-full bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="flex items-center gap-2 text-[14px] text-[#64748B]">
            <ButtonSpinner className="w-4 h-4 text-[#2563EB]" />
            Loading…
          </div>
        </main>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
