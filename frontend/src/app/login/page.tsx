import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { ClerkAuthScreen } from '@/components/auth/ClerkAuthScreen';
import { usesClerk } from '@/lib/auth/provider';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';

export const metadata: Metadata = {
  title: 'Welcome Back — BriefResolve',
  description: 'Sign in to continue to BriefResolve.',
};

export default async function LoginPage() {
  if (usesClerk()) {
    if ((await auth()).userId) redirect('/auth/select-role');
    return <ClerkAuthScreen />;
  }
  return (
    <AuthModalProvider initialOpen initialMode="login">
      <Landing />
    </AuthModalProvider>
  );
}
