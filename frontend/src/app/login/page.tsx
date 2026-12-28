import { redirect } from 'next/navigation';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';
import { readNativeSession } from '@/lib/auth/identity';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in — BriefResolve' };

export default async function LoginPage() {
  if (isSupabaseConfigured() && await readNativeSession(await createSupabaseServerClient())) redirect('/auth/select-role');
  return <AuthModalProvider initialOpen initialMode="login"><Landing /></AuthModalProvider>;
}
