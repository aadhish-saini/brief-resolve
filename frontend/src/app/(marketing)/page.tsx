import type { Metadata } from 'next';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';

export const metadata: Metadata = {
  title: 'BriefResolve — Clarity before development',
  description:
    'Turn a vague request into a clear brief, then find the right developer to build it.',
};

export default function LandingPage() {
  return (
    <AuthModalProvider>
      <Landing />
    </AuthModalProvider>
  );
}
