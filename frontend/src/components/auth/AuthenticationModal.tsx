'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import { SocialAuthButtons } from './SocialAuthButtons';
import { RoleSelector } from './RoleSelector';
import type { UserRole } from '@/lib/supabase/roles';
import {
  completePasswordReset,
  requestPasswordReset,
  signInWithEmail,
  signInWithOAuthProvider,
  signUpWithEmail,
  verifySignUpEmailCode,
  type OAuthProvider,
} from '@/lib/auth/auth-service';
import {
  validateLoginField,
  validateLoginForm,
  type LoginFormErrors,
} from '@/lib/validation/login';
import {
  MIN_PASSWORD_LENGTH,
  validateRegisterField,
  validateRegisterForm,
  type RegisterFormErrors,
} from '@/lib/validation/register';

export type AuthModalMode = 'login' | 'signup' | 'forgot';

interface AuthenticationModalProps {
  isOpen: boolean;
  mode: AuthModalMode;
  initialRole?: UserRole;
  initialError?: string | null;
  onModeChange: (nextMode: AuthModalMode) => void;
  onClose: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AuthenticationModal({
  isOpen,
  mode,
  initialRole = 'client',
  initialError = null,
  onModeChange,
  onClose,
}: AuthenticationModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginErrors, setLoginErrors] = useState<LoginFormErrors>({});

  // Signup state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [signupErrors, setSignupErrors] = useState<
    RegisterFormErrors & { acceptTerms?: string }
  >({});
  const [signupVerifyCode, setSignupVerifyCode] = useState('');
  const [signupVerifyPending, setSignupVerifyPending] = useState(false);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotError, setForgotError] = useState<string | undefined>();
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');

  // Shared status
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<OAuthProvider | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock background scroll & handle Escape key
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setSelectedRole(initialRole);
    }
  }, [isOpen, initialRole]);

  useEffect(() => {
    setLoginErrors({});
    setSignupErrors({});
    setForgotError(undefined);
    setSignupVerifyPending(false);
    setSignupVerifyCode('');
    setResetCodeSent(false);
    setResetCode('');
    setResetNewPassword('');
    setIsSubmitting(false);
    setOauthLoading(null);
    setFeedback(initialError ? { tone: 'error', text: initialError } : null);
  }, [mode, isOpen, initialError]);

  if (!mounted || !isOpen) return null;

  const isBusy = isSubmitting || oauthLoading !== null;

  async function handleOAuth(provider: 'Google' | 'GitHub') {
    const key: OAuthProvider = provider === 'Google' ? 'google' : 'github';
    setFeedback(null);
    setOauthLoading(key);

    // Both Google and GitHub route strictly through Clerk
    const result = await signInWithOAuthProvider(key, {
      role: selectedRole,
      intent: mode === 'signup' ? 'signup' : 'login',
    });
    if (!result.ok) {
      setOauthLoading(null);
      setFeedback({
        tone: 'error',
        text: result.error ?? `Could not start ${provider} authentication.`,
      });
    }
  }

  async function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const errors = validateLoginForm({ email: loginEmail, password: loginPassword });
    if (Object.keys(errors).length > 0) {
      setLoginErrors(errors);
      return;
    }

    setLoginErrors({});
    setIsSubmitting(true);

    const result = await signInWithEmail(loginEmail, loginPassword, selectedRole);
    setIsSubmitting(false);

    if (!result.ok) {
      setFeedback({
        tone: 'error',
        text: result.error ?? 'Unable to sign in.',
      });
      return;
    }

    onClose();
    if (result.redirectPath) {
      router.push(result.redirectPath);
      router.refresh();
    }
  }

  async function handleSignupSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const values = {
      fullName,
      email: signupEmail,
      password: signupPassword,
      confirmPassword,
    };
    const errors: RegisterFormErrors & { acceptTerms?: string } =
      validateRegisterForm(values);
    if (!acceptTerms) {
      errors.acceptTerms = 'Please accept the Terms and Conditions to continue.';
    }

    if (Object.keys(errors).length > 0) {
      setSignupErrors(errors);
      return;
    }

    if (signupVerifyPending) {
      if (!signupVerifyCode.trim()) {
        setFeedback({ tone: 'error', text: 'Enter the 6-digit verification code from your email.' });
        return;
      }
      setIsSubmitting(true);
      const verified = await verifySignUpEmailCode(signupVerifyCode, selectedRole);
      setIsSubmitting(false);
      if (!verified.ok) {
        setFeedback({ tone: 'error', text: verified.error ?? 'Invalid verification code.' });
        return;
      }
      onClose();
      if (verified.redirectPath) {
        router.push(verified.redirectPath);
        router.refresh();
      }
      return;
    }

    setSignupErrors({});
    setIsSubmitting(true);

    const result = await signUpWithEmail({
      fullName,
      email: signupEmail,
      password: signupPassword,
      role: selectedRole,
    });
    setIsSubmitting(false);

    if (!result.ok) {
      setFeedback({
        tone: 'error',
        text: result.error ?? 'Unable to create your account.',
      });
      return;
    }

    if (result.requiresEmailVerification) {
      setSignupVerifyPending(true);
      setFeedback({
        tone: 'success',
        text: result.message ?? 'Enter the 6-digit verification code sent to your email.',
      });
      return;
    }

    onClose();
    if (result.redirectPath) {
      router.push(result.redirectPath);
      router.refresh();
    }
  }

  async function handleForgotSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const trimmed = forgotEmail.trim();
    if (!trimmed) {
      setForgotError('Please enter your email address.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setForgotError('Please enter a valid email address.');
      return;
    }

    if (resetCodeSent) {
      if (!resetCode.trim()) {
        setFeedback({ tone: 'error', text: 'Enter the 6-digit reset code from your email.' });
        return;
      }
      if (resetNewPassword.length < MIN_PASSWORD_LENGTH) {
        setFeedback({
          tone: 'error',
          text: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        });
        return;
      }
      setIsSubmitting(true);
      const resetRes = await completePasswordReset(resetCode, resetNewPassword);
      setIsSubmitting(false);
      if (!resetRes.ok) {
        setFeedback({ tone: 'error', text: resetRes.error ?? 'Unable to reset password.' });
        return;
      }
      onClose();
      if (resetRes.redirectPath) {
        router.push(resetRes.redirectPath);
        router.refresh();
      }
      return;
    }

    setForgotError(undefined);
    setIsSubmitting(true);

    const result = await requestPasswordReset(trimmed);
    setIsSubmitting(false);

    if (!result.ok) {
      setFeedback({
        tone: 'error',
        text: result.error ?? 'Unable to send reset code.',
      });
      return;
    }

    setResetCodeSent(true);
    setFeedback({
      tone: 'success',
      text: result.message ?? 'We sent a 6-digit reset code to your email.',
    });
  }

  const inputBaseClass = (hasError: boolean, compact = false) =>
    `w-full ${compact ? 'h-10' : 'h-11'} rounded-[12px] border bg-white px-3.5 text-[14px] text-[#172B4D] placeholder:text-[#94A3B8] transition-all duration-150 focus:outline-none ${
      hasError
        ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/15'
        : 'border-[#E2E8F0] hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15'
    }`;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      onClick={onClose}
      style={{
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
      className="br-modal-overlay no-scrollbar fixed inset-0 z-[999] flex items-center justify-center p-3 sm:p-4 bg-[#0F1B33]/55 overflow-y-auto"
    >
      {/* Modal Shell (fits cleanly in 1280x720+ without scroll; naturally scrolls on tiny screens) */}
      <div
        onClick={(event) => event.stopPropagation()}
        className={`br-modal-card relative w-full ${
          mode === 'signup' ? 'max-w-[560px]' : 'max-w-[500px]'
        } max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col rounded-[22px] bg-white border border-[#E5EAF1] shadow-[0_32px_90px_rgba(15,27,51,0.28)] overflow-hidden my-auto`}
      >
        {/* Accessible Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full inline-flex items-center justify-center bg-white/90 text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={2} />
        </button>

        {/* Scrollable Inner Area (only scrolls on very short/mobile viewports) */}
        <div
          className={`no-scrollbar overflow-y-auto overflow-x-hidden ${
            mode === 'signup' ? 'px-5 py-4 sm:px-8 sm:py-5' : 'px-5 py-5 sm:px-8 sm:py-6'
          }`}
        >
          <div key={mode} className="br-modal-view">
            {/* Circular BriefResolve Logo + Heading */}
            <div className="flex flex-col items-center text-center">
              <img
                src="/icons/brief_resolve_logo.png"
                alt="BriefResolve logo"
                className={`${
                  mode === 'signup' ? 'w-11 h-11' : 'w-[52px] h-[52px]'
                } object-contain select-none`}
              />

              {mode === 'login' && (
                <>
                  <h2
                    id="auth-modal-heading"
                    className="mt-2.5 text-[23px] leading-[1.18] tracking-[-0.03em] font-semibold text-[#172B4D]"
                  >
                    Welcome back
                  </h2>
                  <p className="mt-0.5 text-[13.5px] leading-[1.4] text-[#64748B]">
                    Please enter your details to sign in.
                  </p>
                </>
              )}

              {mode === 'signup' && (
                <>
                  <h2
                    id="auth-modal-heading"
                    className="mt-2 text-[22px] leading-[1.18] tracking-[-0.03em] font-semibold text-[#172B4D]"
                  >
                    Create your account
                  </h2>
                  <p className="mt-0.5 text-[13px] leading-[1.4] text-[#64748B]">
                    Start turning messy messages into clear project briefs.
                  </p>
                </>
              )}

              {mode === 'forgot' && (
                <>
                  <h2
                    id="auth-modal-heading"
                    className="mt-2.5 text-[23px] leading-[1.18] tracking-[-0.03em] font-semibold text-[#172B4D]"
                  >
                    Forgot Password?
                  </h2>
                  <p className="mt-1 text-[13.5px] leading-[1.45] text-[#64748B] max-w-[360px]">
                    Enter your email address to receive a password reset link.
                  </p>
                </>
              )}
            </div>

            {/* ================= LOGIN VIEW ================= */}
            {mode === 'login' && (
              <div className="mt-3.5">
                <div className="mb-3">
                  <RoleSelector
                    value={selectedRole}
                    onChange={(nextRole) => {
                      setSelectedRole(nextRole);
                      setFeedback(null);
                    }}
                    disabled={isBusy}
                    compact
                  />
                </div>
                <SocialAuthButtons onSelectProvider={handleOAuth} disabled={isBusy} />

                <div className="my-3 flex items-center" role="separator" aria-label="OR">
                  <span className="flex-1 border-t border-[#E2E8F0]" />
                  <span className="px-3 text-[11px] font-semibold tracking-[0.08em] text-[#94A3B8]">
                    OR
                  </span>
                  <span className="flex-1 border-t border-[#E2E8F0]" />
                </div>

                <form onSubmit={handleLoginSubmit} noValidate className="flex flex-col gap-2.5">
                  <div>
                    <label
                      htmlFor="modal-login-email"
                      className="block text-[12.5px] font-medium text-[#172B4D] mb-1"
                    >
                      E-Mail Address
                    </label>
                    <input
                      id="modal-login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="Enter your email..."
                      value={loginEmail}
                      disabled={isBusy}
                      aria-invalid={Boolean(loginErrors.email)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLoginEmail(val);
                        setFeedback(null);
                        if (loginErrors.email) {
                          setLoginErrors((prev) => ({
                            ...prev,
                            email: validateLoginField('email', {
                              email: val,
                              password: loginPassword,
                            }),
                          }));
                        }
                      }}
                      className={inputBaseClass(Boolean(loginErrors.email), true)}
                    />
                    {loginErrors.email && (
                      <p role="alert" className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-[#DC2626]">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{loginErrors.email}</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="modal-login-password"
                      className="block text-[12.5px] font-medium text-[#172B4D] mb-1"
                    >
                      Password
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="modal-login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password..."
                        value={loginPassword}
                        disabled={isBusy}
                        aria-invalid={Boolean(loginErrors.password)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLoginPassword(val);
                          setFeedback(null);
                          if (loginErrors.password) {
                            setLoginErrors((prev) => ({
                              ...prev,
                              password: validateLoginField('password', {
                                email: loginEmail,
                                password: val,
                              }),
                            }));
                          }
                        }}
                        className={`${inputBaseClass(Boolean(loginErrors.password), true)} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((s) => !s)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showLoginPassword}
                        className="absolute right-2 w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {loginErrors.password && (
                      <p role="alert" className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-[#DC2626]">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{loginErrors.password}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="modal-remember-me"
                      className="inline-flex items-center gap-2 text-[13px] text-[#475569] cursor-pointer select-none"
                    >
                      <input
                        id="modal-remember-me"
                        type="checkbox"
                        checked={rememberMe}
                        disabled={isBusy}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded-[4px] border border-[#CBD5E1] accent-[#2563EB] cursor-pointer"
                      />
                      <span>Remember Me</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => onModeChange('forgot')}
                      className="text-[13px] font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline underline-offset-2 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="mt-0.5 w-full h-[42px] rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-all duration-150 disabled:opacity-70 cursor-pointer"
                  >
                    {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{oauthLoading ? `Redirecting to ${oauthLoading}…` : 'Sign In'}</span>
                  </button>

                  {feedback && (
                    <div
                      role={feedback.tone === 'error' ? 'alert' : 'status'}
                      className={`rounded-[12px] border px-3.5 py-2 flex items-start gap-2 text-[12.5px] leading-[17px] ${
                        feedback.tone === 'error'
                          ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                          : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                      }`}
                    >
                      {feedback.tone === 'error' ? (
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#22C55E]" />
                      )}
                      <span>{feedback.text}</span>
                    </div>
                  )}
                </form>

                <p className="mt-3.5 text-center text-[13px] text-[#64748B]">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => onModeChange('signup')}
                    className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline underline-offset-2 cursor-pointer"
                  >
                    Sign Up
                  </button>
                </p>
              </div>
            )}

            {/* ================= SIGNUP VIEW ================= */}
            {mode === 'signup' && (
              <div className="mt-2.5">
                <div className="mb-2.5">
                  <RoleSelector
                    value={selectedRole}
                    onChange={(nextRole) => {
                      setSelectedRole(nextRole);
                      setFeedback(null);
                    }}
                    disabled={isBusy}
                    compact
                  />
                </div>
                <SocialAuthButtons onSelectProvider={handleOAuth} disabled={isBusy} />

                <div className="my-2.5 flex items-center" role="separator" aria-label="OR">
                  <span className="flex-1 border-t border-[#E2E8F0]" />
                  <span className="px-3 text-[11px] font-semibold tracking-[0.08em] text-[#94A3B8]">
                    OR
                  </span>
                  <span className="flex-1 border-t border-[#E2E8F0]" />
                </div>

                <form onSubmit={handleSignupSubmit} noValidate className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="modal-signup-name"
                        className="block text-[12.5px] font-medium text-[#172B4D] mb-1"
                      >
                        Full Name
                      </label>
                      <input
                        id="modal-signup-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Full name"
                        value={fullName}
                        disabled={isBusy}
                        aria-invalid={Boolean(signupErrors.fullName)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFullName(val);
                          setFeedback(null);
                          if (signupErrors.fullName) {
                            setSignupErrors((prev) => ({
                              ...prev,
                              fullName: validateRegisterField('fullName', {
                                fullName: val,
                                email: signupEmail,
                                password: signupPassword,
                                confirmPassword,
                              }),
                            }));
                          }
                        }}
                        className={inputBaseClass(Boolean(signupErrors.fullName), true)}
                      />
                      {signupErrors.fullName && (
                        <p role="alert" className="mt-1 text-[11.5px] text-[#DC2626]">
                          {signupErrors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="modal-signup-email"
                        className="block text-[12.5px] font-medium text-[#172B4D] mb-1"
                      >
                        E-Mail Address
                      </label>
                      <input
                        id="modal-signup-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        value={signupEmail}
                        disabled={isBusy}
                        aria-invalid={Boolean(signupErrors.email)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSignupEmail(val);
                          setFeedback(null);
                          if (signupErrors.email) {
                            setSignupErrors((prev) => ({
                              ...prev,
                              email: validateRegisterField('email', {
                                fullName,
                                email: val,
                                password: signupPassword,
                                confirmPassword,
                              }),
                            }));
                          }
                        }}
                        className={inputBaseClass(Boolean(signupErrors.email), true)}
                      />
                      {signupErrors.email && (
                        <p role="alert" className="mt-1 text-[11.5px] text-[#DC2626]">
                          {signupErrors.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="modal-signup-password"
                        className="block text-[12.5px] font-medium text-[#172B4D] mb-1"
                      >
                        Password
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="modal-signup-password"
                          type={showSignupPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
                          value={signupPassword}
                          disabled={isBusy}
                          aria-invalid={Boolean(signupErrors.password)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSignupPassword(val);
                            setFeedback(null);
                            if (signupErrors.password || signupErrors.confirmPassword) {
                              const nextVals = { fullName, email: signupEmail, password: val, confirmPassword };
                              setSignupErrors((prev) => ({
                                ...prev,
                                password: prev.password ? validateRegisterField('password', nextVals) : undefined,
                                confirmPassword: prev.confirmPassword
                                  ? validateRegisterField('confirmPassword', nextVals)
                                  : undefined,
                              }));
                            }
                          }}
                          className={`${inputBaseClass(Boolean(signupErrors.password), true)} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword((s) => !s)}
                          aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1.5 w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {signupErrors.password && (
                        <p role="alert" className="mt-1 text-[11.5px] text-[#DC2626]">
                          {signupErrors.password}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="modal-signup-confirm"
                        className="block text-[12.5px] font-medium text-[#172B4D] mb-1"
                      >
                        Confirm Password
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="modal-signup-confirm"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Confirm password"
                          value={confirmPassword}
                          disabled={isBusy}
                          aria-invalid={Boolean(signupErrors.confirmPassword)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setConfirmPassword(val);
                            setFeedback(null);
                            if (signupErrors.confirmPassword) {
                              setSignupErrors((prev) => ({
                                ...prev,
                                confirmPassword: validateRegisterField('confirmPassword', {
                                  fullName,
                                  email: signupEmail,
                                  password: signupPassword,
                                  confirmPassword: val,
                                }),
                              }));
                            }
                          }}
                          className={`${inputBaseClass(Boolean(signupErrors.confirmPassword), true)} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((s) => !s)}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute right-1.5 w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {signupErrors.confirmPassword && (
                        <p role="alert" className="mt-1 text-[11.5px] text-[#DC2626]">
                          {signupErrors.confirmPassword}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-terms"
                      className="inline-flex items-start gap-2 text-[12px] leading-[17px] text-[#475569] cursor-pointer select-none"
                    >
                      <input
                        id="modal-terms"
                        type="checkbox"
                        checked={acceptTerms}
                        disabled={isBusy}
                        onChange={(e) => {
                          setAcceptTerms(e.target.checked);
                          if (e.target.checked && signupErrors.acceptTerms) {
                            setSignupErrors((prev) => ({ ...prev, acceptTerms: undefined }));
                          }
                        }}
                        className="mt-0.5 w-4 h-4 rounded-[4px] border border-[#CBD5E1] accent-[#2563EB] cursor-pointer shrink-0"
                      />
                      <span>
                        I agree to the{' '}
                        <Link
                          href="/terms"
                          onClick={onClose}
                          className="font-medium text-[#2563EB] hover:underline underline-offset-2"
                        >
                          Terms and Conditions
                        </Link>{' '}
                        and{' '}
                        <Link
                          href="/privacy"
                          onClick={onClose}
                          className="font-medium text-[#2563EB] hover:underline underline-offset-2"
                        >
                          Privacy Policy
                        </Link>
                        .
                      </span>
                    </label>
                    {signupErrors.acceptTerms && (
                      <p role="alert" className="mt-1 text-[11.5px] text-[#DC2626]">
                        {signupErrors.acceptTerms}
                      </p>
                    )}
                  </div>

                  <div id="clerk-captcha" />
                  {signupVerifyPending && (
                    <div>
                      <label
                        htmlFor="modal-signup-code"
                        className="block text-[12.5px] font-medium text-[#172B4D] mb-1"
                      >
                        6-Digit Verification Code
                      </label>
                      <input
                        id="modal-signup-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="Enter 6-digit code from email"
                        value={signupVerifyCode}
                        disabled={isBusy}
                        onChange={(e) => {
                          setSignupVerifyCode(e.target.value);
                          setFeedback(null);
                        }}
                        className={`${inputBaseClass(false, true)} tracking-widest`}
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="mt-0.5 w-full h-[42px] rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-all duration-150 disabled:opacity-70 cursor-pointer"
                  >
                    {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {oauthLoading
                        ? `Redirecting to ${oauthLoading}…`
                        : signupVerifyPending
                        ? 'Verify & Continue'
                        : 'Create Account'}
                    </span>
                  </button>

                  {feedback && (
                    <div
                      role={feedback.tone === 'error' ? 'alert' : 'status'}
                      className={`rounded-[12px] border px-3.5 py-2 flex items-start gap-2 text-[12px] leading-[17px] ${
                        feedback.tone === 'error'
                          ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                          : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                      }`}
                    >
                      {feedback.tone === 'error' ? (
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#22C55E]" />
                      )}
                      <span>{feedback.text}</span>
                    </div>
                  )}
                </form>

                <p className="mt-3 text-center text-[13px] text-[#64748B]">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => onModeChange('login')}
                    className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline underline-offset-2 cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            )}

            {/* ================= FORGOT PASSWORD VIEW ================= */}
            {mode === 'forgot' && (
              <div className="mt-6">
                <form onSubmit={handleForgotSubmit} noValidate className="flex flex-col gap-4">
                  <div>
                    <label
                      htmlFor="modal-forgot-email"
                      className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
                    >
                      E-Mail Address
                    </label>
                    <input
                      id="modal-forgot-email"
                      type="email"
                      autoComplete="email"
                      placeholder="Enter your email..."
                      value={forgotEmail}
                      disabled={isBusy}
                      aria-invalid={Boolean(forgotError)}
                      onChange={(e) => {
                        setForgotEmail(e.target.value);
                        setFeedback(null);
                        if (forgotError) setForgotError(undefined);
                      }}
                      className={inputBaseClass(Boolean(forgotError))}
                    />
                    {forgotError && (
                      <p role="alert" className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] text-[#DC2626]">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{forgotError}</span>
                      </p>
                    )}
                  </div>

                  {resetCodeSent && (
                    <>
                      <div>
                        <label
                          htmlFor="modal-reset-code"
                          className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
                        >
                          6-Digit Reset Code
                        </label>
                        <input
                          id="modal-reset-code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="123456"
                          value={resetCode}
                          disabled={isBusy}
                          onChange={(e) => {
                            setResetCode(e.target.value);
                            setFeedback(null);
                          }}
                          className={`${inputBaseClass(false)} tracking-widest`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="modal-reset-password"
                          className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
                        >
                          New Password
                        </label>
                        <input
                          id="modal-reset-password"
                          type="password"
                          autoComplete="new-password"
                          placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
                          value={resetNewPassword}
                          disabled={isBusy}
                          onChange={(e) => {
                            setResetNewPassword(e.target.value);
                            setFeedback(null);
                          }}
                          className={inputBaseClass(false)}
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="mt-1 w-full h-11 rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-all duration-150 disabled:opacity-70 cursor-pointer"
                  >
                    {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{resetCodeSent ? 'Reset Password' : 'Send Reset Code'}</span>
                  </button>

                  {feedback && (
                    <div
                      role={feedback.tone === 'error' ? 'alert' : 'status'}
                      className={`rounded-[12px] border px-3.5 py-2.5 flex items-start gap-2 text-[12.5px] leading-[18px] ${
                        feedback.tone === 'error'
                          ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                          : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                      }`}
                    >
                      {feedback.tone === 'error' ? (
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#22C55E]" />
                      )}
                      <span>{feedback.text}</span>
                    </div>
                  )}
                </form>

                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => onModeChange('login')}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline underline-offset-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Sign In</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
