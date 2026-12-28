'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X } from 'lucide-react';
import { RoleSelector } from './RoleSelector';
import type { UserRole } from '@/lib/supabase/roles';
import {
  completePasswordReset, requestPasswordReset, signInWithEmail, signUpWithEmail, verifySignUpEmailCode,
} from '@/lib/auth/auth-service';

export type AuthModalMode = 'login' | 'signup' | 'forgot';

const title = { login: 'Welcome back', signup: 'Create your account', forgot: 'Reset your password' };
const inputClass = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-blue-600';
const buttonClass = 'flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60';

interface AuthFormProps {
  mode: AuthModalMode;
  initialRole?: UserRole;
  initialError?: string | null;
  onModeChange: (mode: AuthModalMode) => void;
}

export function AuthenticationForm({ mode, initialRole = 'client', initialError, onModeChange }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(initialRole);
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState(initialError ?? '');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const fields = new FormData(event.currentTarget);
      const value = (name: string) => String(fields.get(name) ?? '');
      const password = value('password');
      if ((mode === 'signup' && !needsCode || mode === 'forgot' && needsCode) && password !== value('confirm')) {
        setError('The passwords do not match.');
        return;
      }
      const result = mode === 'login' ? await signInWithEmail(email, password)
        : mode === 'signup' ? needsCode ? await verifySignUpEmailCode(email, value('code'))
          : await signUpWithEmail({ email, password, fullName: value('name'), acceptTerms: fields.has('terms') })
        : needsCode ? await completePasswordReset(email, value('code'), password) : await requestPasswordReset(email);
      if (!result.ok) {
        setError(result.error ?? 'Please try again.');
        return;
      }
      if (result.redirectPath) {
        const redirectPath = mode === 'signup' ? `/auth/select-role?role=${role}` : result.redirectPath;
        window.location.assign(redirectPath);
        return;
      }
      setNeedsCode(result.requiresEmailVerification === true || mode === 'forgot');
    } finally {
      setBusy(false);
    }
  }

  const showPassword = mode === 'login' || (mode === 'signup' && !needsCode) || (mode === 'forgot' && needsCode);
  return (
    <form onSubmit={submit} className="grid gap-4">
      <div>
        <h2 id="authentication-title" className="font-display text-3xl font-bold tracking-tight text-[#172B4D]">{title[mode]}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {needsCode ? 'Enter the six-digit code from your email.' : mode === 'login'
            ? 'Sign in with your email and password.' : mode === 'signup'
              ? 'Choose your workspace and verify your email to get started.' : 'Enter your email to receive a reset code.'}
        </p>
      </div>
      {mode === 'signup' && !needsCode && <RoleSelector value={role} onChange={setRole} compact />}
      {mode === 'signup' && !needsCode && (
        <label className="grid gap-1.5 text-sm font-medium">Full name
          <input className={inputClass} name="name" autoComplete="name" required maxLength={150} />
        </label>
      )}
      <label className="grid gap-1.5 text-sm font-medium">Email address
        <input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254}
          value={email} onChange={event => setEmail(event.target.value)} readOnly={needsCode} />
      </label>
      {needsCode && (
        <label className="grid gap-1.5 text-sm font-medium">Verification code
          <input className={inputClass} name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} />
        </label>
      )}
      {showPassword && (
        <label className="grid gap-1.5 text-sm font-medium">{mode === 'forgot' ? 'New password' : 'Password'}
          <input className={inputClass} name="password" type="password" required minLength={mode === 'login' ? undefined : 8}
            maxLength={mode === 'login' ? 1024 : 72} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        </label>
      )}
      {showPassword && mode !== 'login' && (
        <label className="grid gap-1.5 text-sm font-medium">Confirm password
          <input className={inputClass} name="confirm" type="password" required autoComplete="new-password" />
        </label>
      )}
      {mode === 'signup' && !needsCode && (
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" name="terms" required className="mt-1 size-4 accent-blue-600" />
          <span>I agree to the <Link href="/terms" target="_blank" className="underline">Terms</Link> and <Link href="/privacy" target="_blank" className="underline">Privacy Policy</Link>.</span>
        </label>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {mode === 'login' && <button type="button" onClick={() => onModeChange('forgot')} className="justify-self-end text-sm font-semibold text-blue-800">Forgot password?</button>}
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : needsCode ? (mode === 'forgot' ? 'Update password' : 'Verify email')
          : mode === 'signup' ? 'Create account' : 'Send reset code'}
      </button>
      {needsCode && <button type="button" disabled={busy} onClick={() => { setNeedsCode(false); setError(''); }} className="text-sm text-blue-800">Use a different email or request a new code</button>}
      <button type="button" disabled={busy} onClick={() => onModeChange(mode === 'login' ? 'signup' : 'login')} className="text-sm font-semibold text-blue-800">
        {mode === 'login' ? 'Create an account' : 'Back to sign in'}
      </button>
    </form>
  );
}

export function AuthenticationModal({ isOpen, onClose, ...form }: AuthFormProps & { isOpen: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (isOpen && !dialog.current?.open) dialog.current?.showModal();
    else if (!isOpen && dialog.current?.open) dialog.current.close();
  }, [isOpen, mounted]);

  if (!mounted || !isOpen) return null;
  return createPortal(
    <dialog ref={dialog} onClose={onClose} aria-labelledby="authentication-title"
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[min(29rem,calc(100%-1rem))] overflow-y-auto rounded-3xl bg-white p-6 text-[#172B4D] shadow-2xl backdrop:bg-slate-950/45 sm:p-8">
      <button type="button" onClick={onClose} aria-label="Close authentication" className="absolute right-4 top-4 rounded-lg p-2 text-slate-600 hover:bg-slate-100"><X size={18} /></button>
      <AuthenticationForm key={`${form.mode}:${form.initialRole}`} {...form} />
    </dialog>, document.body,
  );
}
