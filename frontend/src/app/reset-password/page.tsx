'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { redirect, useRouter } from 'next/navigation';
import { usesClerk } from '@/lib/auth/provider';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { updatePassword } from '@/lib/supabase/auth-service';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getRoleHomePath, isValidRole } from '@/lib/supabase/roles';

export default function ResetPasswordPage() {
  if (usesClerk()) redirect('/account');
  return <LegacyResetPassword />;
}

function LegacyResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    if (password.length < 8) {
      setFeedback({ tone: 'error', text: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ tone: 'error', text: 'Passwords do not match.' });
      return;
    }

    setIsSubmitting(true);
    const result = await updatePassword(password);
    setIsSubmitting(false);

    if (!result.ok) {
      setFeedback({
        tone: 'error',
        text: result.error ?? 'Could not update your password. Request a new reset link.',
      });
      return;
    }

    setFeedback({ tone: 'success', text: result.message ?? 'Password updated.' });

    // Redirect based on authoritative database role
    let destination = '/client/dashboard';
    if (isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('user_id', user.id)
          .maybeSingle();
        if (isValidRole(profile?.role)) {
          destination = getRoleHomePath(profile.role);
        }
      }
    }

    window.setTimeout(() => {
      router.push(destination);
      router.refresh();
    }, 900);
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
            Set a new password
          </h1>
          <p className="mt-1.5 text-[14px] text-[#64748B]">
            Choose a strong password for your BriefResolve account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                className="w-full h-11 rounded-[10px] border border-[#CBD5E1] bg-white pl-3.5 pr-10 text-[14px] text-[#172B4D] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-new-password"
              className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
            >
              Confirm Password
            </label>
            <input
              id="confirm-new-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              autoComplete="new-password"
              className="w-full h-11 rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-[14px] text-[#172B4D] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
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
            className="mt-1 w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-[#64748B]">
          Remembered your password?{' '}
          <Link href="/?auth=login" className="text-[#2563EB] font-medium hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </main>
  );
}
