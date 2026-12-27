'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, KeyRound, Loader2, LogOut } from 'lucide-react';
import { RoleSelector } from './RoleSelector';
import { signOutUser } from '@/lib/supabase/auth-service';
import type { UserRole } from '@/lib/supabase/roles';

interface SelectRoleCardProps {
  email: string;
<<<<<<< HEAD
  initialRole?: UserRole;
}

export function SelectRoleCard({ email, initialRole = 'client' }: SelectRoleCardProps) {
=======
  initialRole: UserRole;
}

export function SelectRoleCard({ email, initialRole }: SelectRoleCardProps) {
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
  const router = useRouter();
  const [role, setRole] = useState<UserRole>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsLink, setNeedsLink] = useState(false);
  const [existingPassword, setExistingPassword] = useState('');
  const [linking, setLinking] = useState(false);

  async function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/assign-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirectPath?: string;
        requiresAccountLink?: boolean;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.redirectPath) {
        if (payload.requiresAccountLink) {
          setNeedsLink(true);
        }
        setError(payload.error || 'Could not save your account role. Please try again.');
        setSubmitting(false);
        return;
      }

      router.push(payload.redirectPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error. Please try again.');
      setSubmitting(false);
    }
  }

  async function handleLinkAccount(e: React.FormEvent) {
    e.preventDefault();
    if (linking || !existingPassword) return;
    setLinking(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/link-existing-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: existingPassword }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirectPath?: string;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.redirectPath) {
        setError(payload.error || 'Could not verify your existing account. Please try again.');
        setLinking(false);
        return;
      }

      router.push(payload.redirectPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error. Please try again.');
      setLinking(false);
    }
  }

  async function handleSignOut() {
    const result = await signOutUser();
    if (!result.ok) {
      setError(result.error || 'Could not sign out. Please try again.');
      return;
    }
    router.push('/');
    router.refresh();
  }

  if (needsLink) {
    return (
      <form
        onSubmit={handleLinkAccount}
        className="relative w-full max-w-[440px] rounded-[28px] bg-white border border-[#E2E8F0] shadow-[0_24px_64px_rgba(23,43,77,0.08)] px-6 py-8 sm:px-9 sm:py-10"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#2563EB]">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="mt-4 text-[22px] sm:text-[24px] leading-[1.2] tracking-[-0.03em] font-semibold text-[#172B4D]">
            Link Existing Account
          </h1>
          <p className="mt-2 text-[13.5px] leading-[1.55] text-[#64748B]">
            An existing BriefResolve profile already uses{' '}
            <span className="font-medium text-[#172B4D]">{email}</span>. Enter your existing
            BriefResolve password to securely link this sign-in while preserving your role,
            projects, messages, and history.
          </p>
        </div>

        <label className="grid gap-1.5 text-[13px] font-medium text-[#172B4D]">
          <span>Existing BriefResolve password</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={existingPassword}
            onChange={(e) => {
              setExistingPassword(e.target.value);
              setError(null);
            }}
            disabled={linking}
            placeholder="Enter your existing password"
            className="h-11 rounded-[12px] border border-[#CBD5E1] px-3.5 text-[14px] text-[#172B4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          />
        </label>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 flex items-start gap-2 text-[12.5px] text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={linking || !existingPassword}
          className="mt-5 w-full h-11 rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] px-5 inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)] disabled:opacity-70 cursor-pointer"
        >
          {linking ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Verifying &amp; linking…</span>
            </>
          ) : (
            <>
              <span>Verify &amp; Link Account</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setNeedsLink(false);
            setExistingPassword('');
            setError(null);
          }}
          className="mt-3 w-full text-[13px] font-medium text-[#64748B] hover:text-[#172B4D] cursor-pointer"
        >
          Back to role selection
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#64748B] hover:text-[#172B4D] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Use a different account</span>
        </button>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleContinue}
      className="relative w-full max-w-[440px] rounded-[28px] bg-white border border-[#E2E8F0] shadow-[0_24px_64px_rgba(23,43,77,0.08)] px-6 py-8 sm:px-9 sm:py-10"
    >
      <div className="flex flex-col items-center text-center mb-6">
        <img
          src="/icons/brief_resolve_logo.png"
          alt="BriefResolve logo"
          className="w-16 h-16 sm:w-[72px] sm:h-[72px] object-contain select-none"
        />
        <h1 className="mt-4 text-[24px] sm:text-[26px] leading-[1.2] tracking-[-0.03em] font-semibold text-[#172B4D]">
          Choose Your Role
        </h1>
        <p className="mt-1.5 text-[14px] leading-[1.5] text-[#64748B]">
          Complete setup for <span className="font-medium text-[#172B4D]">{email}</span>. This
          selection will be permanently linked to your account.
        </p>
      </div>

      <RoleSelector
        value={role}
        onChange={(next) => {
          setRole(next);
          setError(null);
        }}
        disabled={submitting}
      />

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 flex items-start gap-2 text-[12.5px] text-[#991B1B]"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 w-full h-11 rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] px-5 inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-all duration-150 disabled:opacity-70 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Saving role…</span>
          </>
        ) : (
          <>
            <span>Continue as {role === 'developer' ? 'Developer' : 'Client'}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleSignOut}
        className="mt-4 w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#64748B] hover:text-[#172B4D] cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span>Use a different account</span>
      </button>
    </form>
  );
}
