import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Welcome Back — BriefResolve',
  description: 'Sign in to continue to BriefResolve.',
};

export default async function LoginPage() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      const resolved = resolveAuthoritativeRole({
        profileRole: profile?.role,
        appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
        userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
        profileRowFound: Boolean(profile) && !profileError,
      });

      redirect(resolved.role ? getRoleHomePath(resolved.role) : '/auth/select-role');
    }
  }

  return (
    <AuthModalProvider initialOpen initialMode="login">
      <Landing />
    </AuthModalProvider>
  );
}
