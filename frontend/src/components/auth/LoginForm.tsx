'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { FormField } from '@/components/ui/FormField';
import { PasswordField } from '@/components/ui/PasswordField';
import { SocialAuthButtons } from './SocialAuthButtons';
import { RoleSelector } from './RoleSelector';
import {
  CaptchaField,
  isHCaptchaConfigured,
  type CaptchaFieldHandle,
} from './CaptchaField';
import type { UserRole } from '@/lib/supabase/roles';
import {
  requestPasswordReset,
  signInWithEmail,
  signInWithOAuthProvider,
} from '@/lib/supabase/auth-service';
import {
  validateLoginField,
  validateLoginForm,
  type LoginFormErrors,
  type LoginFormValues,
} from '@/lib/validation/login';

const INITIAL_VALUES: LoginFormValues = {
  email: '',
  password: '',
  rememberMe: false,
};

export function LoginForm() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<UserRole>('client');
  const [values, setValues] = useState<LoginFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<LoginFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'github' | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string>('');
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const captchaRef = useRef<CaptchaFieldHandle>(null);
  const captchaRequired = isHCaptchaConfigured();

  function resetCaptcha() {
    setCaptchaToken('');
    captchaRef.current?.reset();
  }

  function handleFieldChange(field: 'email' | 'password', nextValue: string) {
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    setNotice(null);

    if (errors[field]) {
      const nextError = validateLoginField(field, nextValues);
      setErrors((prev) => ({ ...prev, [field]: nextError }));
    }
  }

  function handleFieldBlur(field: 'email' | 'password') {
    if (!values[field] && !errors[field]) return;
    const error = validateLoginField(field, values);
    setErrors((prev) => ({ ...prev, [field]: error }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    const validationErrors = validateLoginForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    if (captchaRequired && !captchaToken) {
      setCaptchaError('Please complete the CAPTCHA verification to sign in.');
      return;
    }

    setErrors({});
    setCaptchaError(null);
    setIsSubmitting(true);

    const result = await signInWithEmail(
      values.email,
      values.password,
      selectedRole,
      captchaToken || undefined
    );
    setIsSubmitting(false);

    if (!result.ok) {
      resetCaptcha();
      setNotice({ tone: 'error', text: result.error ?? 'Unable to sign in.' });
      return;
    }

    resetCaptcha();
    if (result.redirectPath) {
      router.push(result.redirectPath);
      router.refresh();
    }
  }

  async function handleForgotPassword() {
    if (!values.email.trim()) {
      setNotice({
        tone: 'error',
        text: 'Enter your email address above first to receive a password reset link.',
      });
      return;
    }
    if (captchaRequired && !captchaToken) {
      setCaptchaError('Please complete the CAPTCHA verification before requesting a reset link.');
      return;
    }
    const result = await requestPasswordReset(values.email, captchaToken || undefined);
    resetCaptcha();
    setNotice(
      result.ok
        ? { tone: 'success', text: result.message ?? 'Password reset link sent.' }
        : { tone: 'error', text: result.error ?? 'Unable to send reset link.' }
    );
  }

  async function handleOAuthClick(provider: 'Google' | 'GitHub') {
    const key = provider === 'Google' ? 'google' : 'github';
    setNotice(null);
    setOauthLoading(key);
    const result = await signInWithOAuthProvider(key, {
      role: selectedRole,
      intent: 'login',
    });
    if (!result.ok) {
      setOauthLoading(null);
      setNotice({
        tone: 'error',
        text: result.error ?? `Unable to start ${provider} sign-in.`,
      });
    }
  }

  return (
    <div className="relative w-full max-w-[440px] rounded-[28px] bg-white border border-[#E2E8F0] shadow-[0_24px_64px_rgba(23,43,77,0.08)] px-6 py-8 sm:px-9 sm:py-10">
      {/* Top-center official circular BriefResolve logo */}
      <div className="flex flex-col items-center text-center mb-7">
        <img
          src="/icons/brief_resolve_logo.png"
          alt="BriefResolve logo"
          className="w-20 h-20 sm:w-[88px] sm:h-[88px] object-contain select-none"
        />

        <h1 className="mt-4 text-[26px] sm:text-[28px] leading-[1.2] tracking-[-0.03em] font-semibold text-[#172B4D]">
          Welcome Back
        </h1>
        <p className="mt-1.5 text-[14.5px] leading-[1.5] text-[#64748B]">
          Sign in to continue to BriefResolve.
        </p>
      </div>

      <div className="mb-5">
        <RoleSelector
          value={selectedRole}
          onChange={(role) => {
            setSelectedRole(role);
            setNotice(null);
          }}
          disabled={isSubmitting || oauthLoading !== null}
          compact
        />
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormField
          id="login-email"
          name="email"
          label="Email address"
          required
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={values.email}
          error={errors.email}
          disabled={isSubmitting}
          onChange={(e) => handleFieldChange('email', e.target.value)}
          onBlur={() => handleFieldBlur('email')}
        />

        <PasswordField
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={values.password}
          error={errors.password}
          disabled={isSubmitting}
          onChange={(e) => handleFieldChange('password', e.target.value)}
          onBlur={() => handleFieldBlur('password')}
        />

        {/* Remember Me & Forgot Password */}
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <label
            htmlFor="remember-me"
            className="inline-flex items-center gap-2 text-[13px] text-[#475569] cursor-pointer select-none"
          >
            <input
              id="remember-me"
              name="rememberMe"
              type="checkbox"
              checked={values.rememberMe}
              disabled={isSubmitting}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, rememberMe: e.target.checked }))
              }
              className="w-4 h-4 rounded-[4px] border border-[#CBD5E1] accent-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
            />
            <span>Remember Me</span>
          </label>

          <button
            type="button"
            onClick={handleForgotPassword}
            className="text-[13px] font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded cursor-pointer"
          >
            Forgot Password?
          </button>
        </div>

        {/* hCaptcha Verification */}
        <CaptchaField
          ref={captchaRef}
          onVerify={(token) => {
            setCaptchaToken(token);
            setCaptchaError(null);
          }}
          onExpire={() => {
            setCaptchaToken('');
            setCaptchaError('CAPTCHA expired. Please verify again.');
          }}
          onError={(msg) => {
            setCaptchaToken('');
            setCaptchaError(msg);
          }}
          error={captchaError}
        />

        {/* Primary Sign In Button */}
        <button
          type="submit"
          disabled={isSubmitting || (captchaRequired && !captchaToken)}
          className="mt-1 w-full h-11 rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] px-5 inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-all duration-150 disabled:opacity-70 disabled:pointer-events-none cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Signing In…</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </>
          )}
        </button>

        {notice && (
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`rounded-[12px] border px-3.5 py-2.5 flex items-start gap-2.5 text-[12.5px] leading-[18px] ${
              notice.tone === 'success'
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {notice.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#22C55E]" />
            ) : (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Divider */}
        <div className="relative my-1 flex items-center" role="separator" aria-label="OR">
          <span className="flex-1 border-t border-[#E2E8F0]" />
          <span className="px-3 text-[11.5px] font-semibold tracking-[0.08em] text-[#94A3B8]">
            OR
          </span>
          <span className="flex-1 border-t border-[#E2E8F0]" />
        </div>

        <SocialAuthButtons
          onSelectProvider={handleOAuthClick}
          disabled={isSubmitting || oauthLoading !== null}
        />

        {/* Bottom Sign Up Link */}
        <p className="mt-2 text-center text-[13.5px] text-[#64748B]">
          Don&apos;t have an account?{' '}
          <Link
            href="/register"
            className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline underline-offset-2 transition-colors"
          >
            Sign Up
          </Link>
        </p>
      </form>
    </div>
  );
}
