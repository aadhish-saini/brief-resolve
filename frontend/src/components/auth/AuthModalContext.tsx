'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usesClerk } from '@/lib/auth/provider';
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

export function AuthModalProvider({
  children,
  initialOpen = false,
  initialMode = 'login',
  initialRole = 'client',
}: AuthModalProviderProps) {
  const router = useRouter();
  const clerkEnabled = usesClerk();
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [externalError, setExternalError] = useState<string | null>(null);

  // Surface cancelled/failed OAuth redirect errors or protected-route prompts
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get('auth');
    const authError = params.get('auth_error');
    const roleParam = params.get('role');

    if (clerkEnabled) {
      if (authParam || authError) router.replace(authParam === 'signup' ? '/register' : '/login');
      return;
    }

    if (roleParam === 'client' || roleParam === 'developer') {
      setRole(roleParam);
    }

    if (authParam === 'login' || authParam === 'signup' || authParam === 'forgot') {
      setMode(authParam);
      setIsOpen(true);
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
  }, [clerkEnabled, router]);

  const openAuthModal = useCallback(
    (nextMode: AuthModalMode = 'login', nextRole?: UserRole) => {
      if (clerkEnabled) {
        router.push(nextMode === 'signup' ? (nextRole ? `/register?role=${nextRole}` : '/register') : '/login');
        return;
      }
      setExternalError(null);
      if (nextRole) setRole(nextRole);
      setMode(nextMode);
      setIsOpen(true);
    },
    [clerkEnabled, router]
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
      {!clerkEnabled && <AuthenticationModal
        isOpen={isOpen}
        mode={mode}
        initialRole={role}
        initialError={externalError}
        onModeChange={(nextMode) => {
          setExternalError(null);
          setMode(nextMode);
        }}
        onClose={closeAuthModal}
      />}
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
