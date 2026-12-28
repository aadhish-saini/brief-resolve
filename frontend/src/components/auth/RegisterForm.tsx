'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
  User,
} from 'lucide-react';
import { FormField } from '@/components/ui/FormField';
import { PasswordField } from '@/components/ui/PasswordField';
import { SocialAuthButtons } from './SocialAuthButtons';
import { RoleSelector } from './RoleSelector';
import type { UserRole } from '@/lib/supabase/roles';
import {
  signInWithOAuthProvider,
  signUpWithEmail,
  verifySignUpEmailCode,
} from '@/lib/auth/auth-service';
import {
  MIN_PASSWORD_LENGTH,
  validateRegisterField,
  validateRegisterForm,
  type RegisterFormErrors,
  type RegisterFormValues,
} from '@/lib/validation/register';

const INITIAL_VALUES: RegisterFormValues = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function RegisterForm() {
  const [selectedRole, setSelectedRole] = useState<UserRole>('client');
  const [values, setValues] = useState<RegisterFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<RegisterFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);

  function handleFieldChange(field: keyof RegisterFormValues, nextValue: string) {
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    setSocialNotice(null);

    // Clear the error immediately once corrected
    if (errors[field]) {
      const nextError = validateRegisterField(field, nextValues);
      setErrors((prev) => ({ ...prev, [field]: nextError }));
    }

    // Re-check confirmPassword match if password changes while confirm has an error
    if (field === 'password' && errors.confirmPassword) {
      const confirmError = validateRegisterField('confirmPassword', nextValues);
      setErrors((prev) => ({ ...prev, confirmPassword: confirmError }));
    }
  }

  function handleFieldBlur(field: keyof RegisterFormValues) {
    if (!values[field] && !errors[field]) return;
    const error = validateRegisterField(field, values);
    setErrors((prev) => ({ ...prev, [field]: error }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSocialNotice(null);

    const validationErrors = validateRegisterForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const result = await signUpWithEmail({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
      role: selectedRole,
    });
    setIsSubmitting(false);

    if (!result.ok) {
      setSocialNotice(result.error ?? 'Unable to create your account.');
      return;
    }

    if (result.requiresEmailVerification) {
      setVerificationMessage(
        result.message ??
          `Account created as ${
            selectedRole === 'developer' ? 'Developer' : 'Client'
          }. Enter the 6-digit verification code sent to your email.`
      );
      return;
    }

    if (result.redirectPath) {
      window.location.assign(result.redirectPath);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!verificationCode.trim() || verifyingCode) return;
    setSocialNotice(null);
    setVerifyingCode(true);
    const res = await verifySignUpEmailCode(verificationCode, selectedRole);
    setVerifyingCode(false);
    if (!res.ok) {
      setSocialNotice(res.error ?? 'Invalid or expired verification code.');
      return;
    }
    if (res.redirectPath) {
      window.location.assign(res.redirectPath);
    }
  }

  async function handleSocialClick(provider: 'Google' | 'GitHub') {
    const key = provider === 'Google' ? 'google' : 'github';
    setSocialNotice(null);
    const result = await signInWithOAuthProvider(key, {
      role: selectedRole,
      intent: 'signup',
    });
    if (!result.ok) {
      setSocialNotice(result.error ?? `Unable to start ${provider} sign-up.`);
      return;
    }

    if (result.redirectPath) {
      window.location.assign(result.redirectPath);
    }
  }

  function handleResetForm() {
    setValues(INITIAL_VALUES);
    setErrors({});
    setVerificationMessage(null);
    setSocialNotice(null);
  }

  return (
    <div className="w-full max-w-[460px] mx-auto rounded-[16px] bg-white border border-[#E2E8F0] shadow-[0_10px_35px_rgba(15,27,70,0.06)] p-6 sm:p-8">
      <div className="mb-5">
        <h2 className="text-[24px] leading-[32px] tracking-[-0.025em] font-semibold text-[#0F1B46]">
          Create Your Account
        </h2>
        <p className="mt-1.5 text-[14px] leading-[20px] text-[#64748B]">
          Join BriefResolve and streamline your project workflow
        </p>
      </div>

      {!verificationMessage && (
        <div className="mb-5">
          <RoleSelector
            value={selectedRole}
            onChange={(role) => {
              setSelectedRole(role);
              setSocialNotice(null);
            }}
            disabled={isSubmitting}
          />
        </div>
      )}

      {verificationMessage ? (
        <form onSubmit={handleVerifyCode} className="flex flex-col gap-4 py-2" role="status" aria-live="polite">
          <div className="rounded-[12px] border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#0F1B46]">
                Confirm your email address
              </p>
              <p className="mt-1 text-[13px] leading-[19px] text-[#475569]">
                {verificationMessage}
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="verify-code" className="block text-[13px] font-medium text-[#0F1B46] mb-1.5">
              6-Digit Verification Code
            </label>
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              placeholder="123456"
              disabled={verifyingCode}
              className="w-full h-11 rounded-[10px] border border-[#CBD5E1] px-3.5 text-[14px] tracking-widest text-[#0F1B46] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
            />
          </div>

          {socialNotice && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] text-[#991B1B]"
            >
              {socialNotice}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleResetForm}
              className="flex-1 h-11 rounded-[10px] border border-[#D8E2EE] bg-white hover:bg-[#F8FAFC] text-[14px] font-medium text-[#0F1B46] transition-colors cursor-pointer"
            >
              Back to Form
            </button>
            <button
              type="submit"
              disabled={verifyingCode || !verificationCode.trim()}
              className="flex-1 h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-[14px] font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-65 cursor-pointer"
            >
              {verifyingCode ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying…</span>
                </>
              ) : (
                <>
                  <span>Verify &amp; Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <FormField
            id="full-name"
            name="fullName"
            label="Full Name"
            required
            icon={User}
            type="text"
            autoComplete="name"
            placeholder="Enter your full name"
            value={values.fullName}
            error={errors.fullName}
            disabled={isSubmitting}
            onChange={(e) => handleFieldChange('fullName', e.target.value)}
            onBlur={() => handleFieldBlur('fullName')}
          />

          <FormField
            id="email"
            name="email"
            label="Email Address"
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
            id="password"
            name="password"
            label="Password"
            autoComplete="new-password"
            placeholder="Create a password"
            hint={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}
            value={values.password}
            error={errors.password}
            disabled={isSubmitting}
            onChange={(e) => handleFieldChange('password', e.target.value)}
            onBlur={() => handleFieldBlur('password')}
          />

          <PasswordField
            id="confirm-password"
            name="confirmPassword"
            label="Confirm Password"
            autoComplete="new-password"
            placeholder="Confirm your password"
            value={values.confirmPassword}
            error={errors.confirmPassword}
            disabled={isSubmitting}
            onChange={(e) => handleFieldChange('confirmPassword', e.target.value)}
            onBlur={() => handleFieldBlur('confirmPassword')}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] px-5 inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white shadow-[0_6px_16px_rgba(37,99,235,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-all duration-150 disabled:opacity-70 disabled:pointer-events-none cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Creating Account…</span>
              </>
            ) : (
              <>
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
              </>
            )}
          </button>

          {/* Divider */}
          <div className="relative my-1 flex items-center" role="separator" aria-label="or continue with">
            <span className="flex-1 border-t border-[#E2E8F0]" />
            <span className="px-3 text-[12px] font-medium text-[#64748B]">
              or continue with
            </span>
            <span className="flex-1 border-t border-[#E2E8F0]" />
          </div>

          <SocialAuthButtons onSelectProvider={handleSocialClick} disabled={isSubmitting} />

          {socialNotice && (
            <div
              role="note"
              className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 flex items-start gap-2 text-[12.5px] leading-[18px] text-[#1E3A8A]"
            >
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#2563EB]" />
              <span>{socialNotice}</span>
            </div>
          )}

          {/* Terms and Privacy */}
          <p className="mt-1 text-center text-[12px] leading-[18px] text-[#64748B]">
            By creating an account, you agree to our{' '}
            <Link
              href="/terms"
              className="text-[#2563EB] hover:text-[#1D4ED8] font-medium hover:underline underline-offset-2"
            >
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link
              href="/privacy"
              className="text-[#2563EB] hover:text-[#1D4ED8] font-medium hover:underline underline-offset-2"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </form>
      )}
    </div>
  );
}
