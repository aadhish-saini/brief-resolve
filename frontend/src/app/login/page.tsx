import type { Metadata } from 'next';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';
import { ClerkAuthScreen } from '@/components/auth/ClerkAuthScreen';
import { isClerkConfigured } from '@/lib/auth/provider';

export const metadata: Metadata = {
  title: 'Welcome Back — BriefResolve',
  description: 'Sign in to continue to BriefResolve.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ verify?: string }> }) {
  const { verify } = await searchParams;
  if (verify === 'required' && isClerkConfigured()) return <ClerkAuthScreen />;

  return (
    <AuthModalProvider initialOpen initialMode="login">
      <Landing />
    </AuthModalProvider>
  );
}
