import { redirect } from 'next/navigation';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';
import { readNativeSession } from '@/lib/auth/identity';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Create an account — BriefResolve' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  if (isSupabaseConfigured() && await readNativeSession(await createSupabaseServerClient())) redirect('/auth/select-role');
  const { role } = await searchParams;
  return <AuthModalProvider initialOpen initialMode="signup" initialRole={role === 'developer' ? 'developer' : 'client'}><Landing /></AuthModalProvider>;
}
