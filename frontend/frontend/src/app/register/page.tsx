import type { Metadata } from 'next';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';

export const metadata: Metadata = {
  title: 'Create Account — BriefResolve',
  description:
    'Join BriefResolve and turn unclear client messages into structured, verified project briefs.',
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role } = await searchParams;
  const initialRole = role === 'developer' ? 'developer' : 'client';

  return (
    <AuthModalProvider initialOpen initialMode="signup" initialRole={initialRole}>
      <Landing />
    </AuthModalProvider>
  );
}
