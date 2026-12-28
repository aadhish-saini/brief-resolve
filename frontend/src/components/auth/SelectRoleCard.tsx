'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Loader2, LogOut } from 'lucide-react';
import { RoleSelector } from './RoleSelector';
import { signOutUser } from '@/lib/supabase/auth-service';
import type { UserRole } from '@/lib/supabase/roles';

interface SelectRoleCardProps {
  email: string;
  initialRole?: UserRole;
}

export function SelectRoleCard({ email, initialRole = 'client' }: SelectRoleCardProps) {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.redirectPath) {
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

  async function handleSignOut() {
    const result = await signOutUser();
    if (!result.ok) {
      setError(result.error || 'Could not sign out. Please try again.');
      return;
    }
    router.push('/');
    router.refresh();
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
