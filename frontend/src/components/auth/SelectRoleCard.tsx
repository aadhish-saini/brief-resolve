'use client';

import { useState, type FormEvent } from 'react';
import { RoleSelector } from './RoleSelector';
import { SignOutActionButton } from './SignOutActionButton';
import type { UserRole } from '@/lib/supabase/roles';

export function SelectRoleCard({ email, initialRole = 'client' }: { email: string; initialRole?: UserRole }) {
  const [role, setRole] = useState(initialRole);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/assign-role', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }),
      });
      const result = await response.json();
      if (response.ok && result.redirectPath) window.location.assign(result.redirectPath);
      else setError(result.error ?? 'Could not save your role. Please try again.');
    } catch {
      setError('Could not reach BriefResolve. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid w-full max-w-md gap-5 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Choose your workspace</h1>
        <p className="mt-2 text-sm text-slate-600">Signed in as {email}. Choose Client to create briefs or Developer to review them.</p>
      </div>
      <RoleSelector value={role} onChange={setRole} disabled={busy} />
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
        {busy ? 'Opening workspace…' : `Continue as ${role === 'client' ? 'Client' : 'Developer'}`}
      </button>
      <SignOutActionButton />
    </form>
  );
}
