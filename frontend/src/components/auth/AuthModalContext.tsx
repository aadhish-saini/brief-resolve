'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { resolveSessionRedirectPath } from '@/lib/auth/auth-service';
import { isClerkConfigured } from '@/lib/auth/provider';
import type { UserRole } from '@/lib/supabase/roles';
import { AuthenticationModal, type AuthModalMode } from './AuthenticationModal';

interface AuthModalContextValue {
  isOpen: boolean;
  mode: AuthModalMode;
  openAuthModal: (initialMode?: AuthModalMode, role?: UserRole) => void;
  closeAuthModal: () => void;
  setMode: (nextMode: AuthModalMode) => void;
}

interface AuthModalProviderProps {
  children: React.ReactNode;
  initialOpen?: boolean;
  initialMode?: AuthModalMode;
  initialRole?: UserRole;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

function hasActiveBrowserClerkSession(): boolean {
  if (typeof window === 'undefined' || !isClerkConfigured()) return false;
  const browser = window as Window & {
    Clerk?: { loaded?: boolean; session?: unknown; user?: unknown };
  };
  return Boolean(browser.Clerk?.loaded && browser.Clerk?.session && browser.Clerk?.user);
}

export function AuthModalProvider({
  children,
  initialOpen = false,
  initialMode = 'login',
  initialRole = 'client',
}: AuthModalProviderProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [externalError, setExternalError] = useState<string | null>(null);
  const [resolvingSession, setResolvingSession] = useState(false);
  const redirectingRef = useRef(false);

  const redirectExistingSession = useCallback(async (allowWorkspaceErrorFallback = false) => {
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    setResolvingSession(true);
    setIsOpen(false);
    setExternalError(null);

    try {
      const resolved = await resolveSessionRedirectPath();
      if (resolved.ok && resolved.redirectPath) {
        if (allowWorkspaceErrorFallback && resolved.redirectPath.includes('status=')) {
          // Stay on landing page gracefully instead of bounce-looping back to an error screen
          redirectingRef.current = false;
          setResolvingSession(false);
          return;
        }
        window.location.assign(resolved.redirectPath);
        return;
      }
    } catch {
      // Fall through to restoring normal UI if session lookup fails
    }

    redirectingRef.current = false;
    setResolvingSession(false);
  }, []);

  // Gracefully route already-authenticated users arriving on `/` (unless they came
  // back specifically from a workspace-error screen, avoiding a redirect loop).
  useEffect(() => {
    if (!isClerkConfigured()) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('from') === 'workspace-error') {
      params.delete('from');
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      return;
    }

    if (params.has('auth_error')) return;

    let cancelled = false;
    const checkExisting = async () => {
      for (let i = 0; i < 20; i++) {
        if (cancelled) return;
        const browser = window as Window & {
          Clerk?: { loaded?: boolean; session?: unknown; user?: unknown };
        };
        if (browser.Clerk?.loaded) {
          if (browser.Clerk.session && browser.Clerk.user) {
            await redirectExistingSession(true);
          }
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    };
    void checkExisting();
    return () => {
      cancelled = true;
    };
  }, [redirectExistingSession]);

  // Surface cancelled/failed OAuth redirect errors or protected-route prompts
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get('auth');
    const authError = params.get('auth_error');
    const roleParam = params.get('role');

    if (roleParam === 'client' || roleParam === 'developer') {
      setRole(roleParam);
    }

    if (authParam === 'login' || authParam === 'signup' || authParam === 'forgot') {
      if (!authError && hasActiveBrowserClerkSession()) {
        void redirectExistingSession(false);
      } else {
        setMode(authParam);
        setIsOpen(true);
      }
    }

    if (authError) {
      setExternalError(authError);
      setIsOpen(true);
    }

    if (authParam || authError || roleParam) {
      params.delete('auth');
      params.delete('auth_error');
      params.delete('role');
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [redirectExistingSession]);

  const openAuthModal = useCallback(
    (nextMode: AuthModalMode = 'login', nextRole?: UserRole) => {
      if ((nextMode === 'login' || nextMode === 'signup') && hasActiveBrowserClerkSession()) {
        void redirectExistingSession(false);
        return;
      }
      setExternalError(null);
      if (nextRole) setRole(nextRole);
      setMode(nextMode);
      setIsOpen(true);
    },
    [redirectExistingSession]
  );

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
    setExternalError(null);
  }, []);

  return (
    <AuthModalContext.Provider
      value={{ isOpen, mode, openAuthModal, closeAuthModal, setMode }}
    >
      {children}
      {resolvingSession && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[1000] grid place-items-center bg-[#0F1B33]/35 backdrop-blur-sm p-4"
        >
          <div className="rounded-[18px] bg-white border border-[#dce5ef] shadow-[0_20px_60px_rgba(15,27,51,0.18)] px-7 py-6 flex flex-col items-center gap-2.5 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#2563eb]" />
            <p className="text-[14.5px] font-semibold text-[#172b4d]">Opening your workspace…</p>
            <p className="text-[12.5px] text-[#53647b]">
              You&apos;re already signed in. Checking your role and account.
            </p>
          </div>
        </div>
      )}
      <AuthenticationModal
        isOpen={isOpen}
        mode={mode}
        initialRole={role}
        initialError={externalError}
        onModeChange={(nextMode) => {
          setExternalError(null);
          setMode(nextMode);
        }}
        onClose={closeAuthModal}
      />
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (!context) {
    throw new Error('useAuthModal must be used inside an AuthModalProvider');
  }
  return context;
}
