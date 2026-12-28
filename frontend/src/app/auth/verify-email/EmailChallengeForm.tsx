'use client';

import { useState, type FormEvent } from 'react';
import { resendSignInCode, verifySignInCode } from '@/lib/auth/auth-service';
import { SignOutActionButton } from '@/components/auth/SignOutActionButton';

export function EmailChallengeForm({ email, canVerify, initialError }: { email: string; canVerify: boolean; initialError?: string }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(initialError ?? '');

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const result = await verifySignInCode(code);
    if (result.ok && result.redirectPath) window.location.assign(result.redirectPath);
    else setMessage(result.error ?? 'Could not verify this code.');
    setBusy(false);
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    const result = await resendSignInCode();
    setMessage(result.ok ? 'A new code was sent. Use the most recent email.' : result.error ?? 'Could not send a code.');
    if (result.ok) setCode('');
    setBusy(false);
  }

  return <form onSubmit={verify} className="grid w-full max-w-md gap-5 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
    <div>
      <h1 className="font-display text-3xl font-bold tracking-tight">Verify your sign-in</h1>
      <p className="mt-2 text-sm text-slate-600">{canVerify ? `Enter the six-digit verification code for ${email}.` : 'Sign out and sign in with your password to get a fresh code.'}</p>
    </div>
    {canVerify && <>
      <label className="grid gap-2 text-sm font-medium">Verification code
        <input value={code} onChange={event => setCode(event.target.value)} required inputMode="numeric" autoComplete="one-time-code"
          pattern="[0-9]{6}" maxLength={6} className="rounded-xl border border-slate-300 px-4 py-3 tracking-widest focus-visible:outline-blue-600" />
      </label>
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
      <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Verify and continue</button>
      <button type="button" onClick={resend} disabled={busy} className="text-sm font-semibold text-blue-800 disabled:opacity-60">Send a new code</button>
    </>}
    <SignOutActionButton />
  </form>;
}
