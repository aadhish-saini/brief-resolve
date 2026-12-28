'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AuthenticationModal, type AuthModalMode } from './AuthenticationModal';
import type { UserRole } from '@/lib/supabase/roles';

interface AuthModalContextValue {
  isOpen: boolean;
  mode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode, role?: UserRole) => void;
  closeAuthModal: () => void;
  setMode: (mode: AuthModalMode) => void;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function AuthModalProvider({ children, initialOpen = false, initialMode = 'login', initialRole = 'client' }: {
  children: ReactNode; initialOpen?: boolean; initialMode?: AuthModalMode; initialRole?: UserRole;
}) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(initialRole);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authMode = params.get('auth');
    if (authMode === 'login' || authMode === 'signup' || authMode === 'forgot') {
      setMode(authMode);
      setRole(params.get('role') === 'developer' ? 'developer' : 'client');
      setError(params.get('auth_error'));
      setIsOpen(true);
    }
  }, []);

  const openAuthModal = useCallback((nextMode: AuthModalMode = 'login', nextRole: UserRole = 'client') => {
    setMode(nextMode);
    setRole(nextRole);
    setError(null);
    setIsOpen(true);
  }, []);
  const closeAuthModal = useCallback(() => setIsOpen(false), []);

  return (
    <AuthModalContext.Provider value={{ isOpen, mode, openAuthModal, closeAuthModal, setMode }}>
      {children}
      <AuthenticationModal isOpen={isOpen} mode={mode} initialRole={role} initialError={error} onModeChange={setMode} onClose={closeAuthModal} />
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (!context) throw new Error('AuthModalProvider is required.');
  return context;
}
