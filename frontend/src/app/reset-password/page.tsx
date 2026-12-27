'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import {
  changePasswordWithReauth,
  completePasswordReset,
  requestPasswordReset,
} from '@/lib/auth/auth-service';
import { getBrowserAuthProvider } from '@/lib/supabase/client';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation/register';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';

type FlowMode = 'checking' | 'recovery-request' | 'recovery-verify' | 'change';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedMode = searchParams.get('mode'); // 'change' | 'recovery' | null

  const [flowMode, setFlowMode] = useState<FlowMode>('checking');
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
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
    async function detect() {
      const provider = await getBrowserAuthProvider();
      if (!active) return;
      if (requestedMode === 'change' && provider === 'clerk') {
        setFlowMode('change');
      } else {
        setFlowMode('recovery-request');
      }
    }
    void detect();
    return () => {
      active = false;
    };
  }, [requestedMode]);

  async function handleRequestCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;
    setFeedback(null);

    if (!email.trim()) {
      setFeedback({ tone: 'error', text: 'Please enter your email address.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await requestPasswordReset(email.trim());
      if (!res.ok) {
        setFeedback({ tone: 'error', text: res.error || 'Could not send reset code.' });
        return;
      }
      setFlowMode('recovery-verify');
      setFeedback({
        tone: 'success',
        text: res.message || 'We sent a 6-digit password reset code to your email.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmitNewPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;
    setFeedback(null);

    if (flowMode === 'recovery-verify' && !resetCode.trim()) {
      setFeedback({ tone: 'error', text: 'Please enter the 6-digit code sent to your email.' });
      return;
    }

    if (flowMode === 'change' && !currentPassword) {
      setFeedback({ tone: 'error', text: 'Please enter your current password.' });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setFeedback({
        tone: 'error',
        text: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({ tone: 'error', text: 'New password and confirmation do not match.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        flowMode === 'change'
          ? await changePasswordWithReauth(currentPassword, newPassword)
          : await completePasswordReset(resetCode, newPassword);

      if (!result.ok) {
        setFeedback({
          tone: 'error',
          text: result.error || 'Could not update your password. Please try again.',
        });
        return;
      }

      setFeedback({
        tone: 'success',
        text:
          result.message ||
          (flowMode === 'change'
            ? 'Your password has been changed successfully.'
            : 'Your password has been reset. Redirecting...'),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setResetCode('');

      window.setTimeout(() => {
        router.push(result.redirectPath || '/account');
        router.refresh();
      }, 950);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen w-full bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-[460px] rounded-[22px] bg-white border border-[#E2E8F0] shadow-[0_24px_60px_rgba(23,43,77,0.08)] p-7 sm:p-9">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/icons/brief_resolve_logo.png"
            alt="BriefResolve"
            className="w-12 h-12 object-contain mb-4"
          />

          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#172B4D]">
            {flowMode === 'change'
              ? 'Change your password'
              : flowMode === 'recovery-verify'
              ? 'Enter reset code'
              : 'Reset your password'}
          </h1>
          <p className="mt-1.5 text-[14px] text-[#64748B]">
            {flowMode === 'change'
              ? 'Verify your current password and choose a new one, or manage security directly in Account Settings.'
              : flowMode === 'recovery-verify'
              ? 'Enter the 6-digit code from your email and choose a new password.'
              : 'Enter your account email and we will send a 6-digit verification code via Clerk.'}
          </p>
        </div>

        {flowMode === 'checking' ? (
          <div className="py-8 flex flex-col items-center gap-3 text-[13.5px] text-[#64748B]">
            <ButtonSpinner className="w-5 h-5 text-[#2563EB]" />
            <span>Checking your session…</span>
          </div>
        ) : flowMode === 'recovery-request' ? (
          <form onSubmit={handleRequestCode} className="flex flex-col gap-4" noValidate>
            <div>
              <label
                htmlFor="reset-email"
                className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                placeholder="you@company.com"
                autoComplete="email"
                className="w-full h-11 rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-[14px] text-[#172B4D] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
              />
            </div>

            {feedback && (
              <div
                role={feedback.tone === 'error' ? 'alert' : 'status'}
                className={`rounded-[10px] border px-3.5 py-2.5 text-[13px] flex items-start gap-2 ${
                  feedback.tone === 'error'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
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
              {isSubmitting ? <ButtonSpinner className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
              <span>{isSubmitting ? 'Sending Code...' : 'Send Reset Code'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitNewPassword} className="flex flex-col gap-4" noValidate>
            {flowMode === 'recovery-verify' && (
              <div>
                <label
                  htmlFor="reset-code"
                  className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
                >
                  6-Digit Verification Code
                </label>
                <input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="123456"
                  className="w-full h-11 rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-[14px] tracking-widest text-[#172B4D] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
                />
              </div>
            )}

            {flowMode === 'change' && (
              <div>
                <label
                  htmlFor="current-password"
                  className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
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
                    className="w-full h-11 rounded-[10px] border border-[#CBD5E1] bg-white pl-3.5 pr-10 text-[14px] text-[#172B4D] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="new-password"
                className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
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
                  className="w-full h-11 rounded-[10px] border border-[#CBD5E1] bg-white pl-3.5 pr-10 text-[14px] text-[#172B4D] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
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
                  className="w-full h-11 rounded-[10px] border border-[#CBD5E1] bg-white pl-3.5 pr-10 text-[14px] text-[#172B4D] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide confirm new password' : 'Show confirm new password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] cursor-pointer"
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
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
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
              {isSubmitting ? <ButtonSpinner className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
              <span>
                {isSubmitting
                  ? 'Updating Password...'
                  : flowMode === 'change'
                  ? 'Change Password'
                  : 'Reset Password'}
              </span>
            </button>
          </form>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[13px] text-[#64748B]">
          {flowMode === 'change' ? (
            <Link href="/account" className="text-[#2563EB] font-medium hover:underline">
              Open Clerk Account Settings
            </Link>
          ) : (
            <Link href="/?auth=login" className="text-[#2563EB] font-medium hover:underline">
              Back to Sign In
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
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
