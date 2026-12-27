'use client';

import React from 'react';
import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';
import { Loader2 } from 'lucide-react';

/**
 * Completes the Clerk OAuth redirect handshake (Google & GitHub) and forwards the user
 * to `/auth/clerk-complete` where BriefResolve persists/checks their role.
 */
export function ClerkCallbackClient() {
  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center bg-[#f3f5f8] text-[#172b4d] px-4">
      <div className="rounded-[18px] bg-white border border-[#dce5ef] shadow-[0_12px_34px_#172b4d0b] px-8 py-7 flex flex-col items-center gap-3 text-center max-w-sm">
        <Loader2 className="w-6 h-6 animate-spin text-[#2563eb]" />
        <p className="text-[15px] font-semibold">Completing sign-in…</p>
        <p className="text-[13px] text-[#53647b]">
          Please wait while we verify your account and open your workspace.
        </p>
      </div>
      <AuthenticateWithRedirectCallback
        signInForceRedirectUrl="/auth/clerk-complete"
        signUpForceRedirectUrl="/auth/clerk-complete"
        signInFallbackRedirectUrl="/auth/clerk-complete"
        signUpFallbackRedirectUrl="/auth/clerk-complete"
      />
    </main>
  );
}
