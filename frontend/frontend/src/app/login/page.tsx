import type { Metadata } from 'next';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';

export const metadata: Metadata = {
  title: 'Welcome Back — BriefResolve',
  description: 'Sign in to continue to BriefResolve.',
};

export default function LoginPage() {
  return (
    <AuthModalProvider initialOpen initialMode="login">
      <Landing />
    </AuthModalProvider>
  );
}
