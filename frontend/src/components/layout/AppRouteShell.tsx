'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import type { WorkspaceUser } from '@/lib/auth/identity';
import { usesClerk } from '@/lib/auth/provider';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import { signOutUser } from '@/lib/supabase/auth-service';

interface AppRouteShellProps {
  children: React.ReactNode;
}

const APP_LINKS = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'New Project', href: '/projects/new' },
  { label: 'Analysis', href: '/projects/demo/analysis' },
  { label: 'Review', href: '/projects/demo/review' },
  { label: 'Questions', href: '/projects/demo/questions' },
  { label: 'Brief', href: '/projects/demo/brief' },
];

export function AppRouteShell({ children }: AppRouteShellProps) {
  const router = useRouter();
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createSupabaseBrowserClient();
    getBrowserWorkspaceUser(supabase).then(({ data }) => {
      setUser(data.user ?? null);
    });

    if (usesClerk()) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    await signOutUser();
    setSigningOut(false);
    router.push('/');
    router.refresh();
  }

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email ||
    null;

  const avatarUrl =
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    null;

  return (
    <div className="min-h-screen w-full flex flex-col bg-surface-alt">
      <header className="w-full h-16 px-6 md:px-10 border-b border-line bg-white flex items-center justify-between gap-4">
        <div className="flex items-center gap-8 min-w-0">
          <BrandLogo href="/" />
          <nav aria-label="Application navigation" className="hidden md:flex items-center gap-5">
            {APP_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-[13px] font-medium text-muted hover:text-ink transition-colors whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {user && displayName ? (
            <>
              <div className="hidden sm:flex items-center gap-2 text-[13px] text-[#172B4D]">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="w-7 h-7 rounded-full object-cover border border-[#E2E8F0]"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[#EFF6FF] text-[#2563EB] text-[11px] font-semibold grid place-items-center">
                    {displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="font-medium max-w-[160px] truncate">{displayName}</span>
              </div>

              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-1.5 text-[12.5px] font-medium text-[#172B4D] transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <Link
              href="/"
              className="text-[13px] font-medium text-brand hover:text-brand-dark transition-colors whitespace-nowrap"
            >
              Public Site
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 w-full">{children}</main>
    </div>
  );
}
