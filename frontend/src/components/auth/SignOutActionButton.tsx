'use client';

import React, { useState } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { signOutUser } from '@/lib/supabase/auth-service';

export function SignOutActionButton() {
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOutUser();
    } finally {
      window.location.assign('/');
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={signingOut}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 hover:underline disabled:opacity-60 cursor-pointer"
    >
      {signingOut ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
      <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
    </button>
  );
}
