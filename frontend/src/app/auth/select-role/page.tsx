import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SelectRoleCard } from '@/components/auth/SelectRoleCard';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Choose Your Role — BriefResolve',
  description: 'Select Client or Developer to finish setting up your BriefResolve account.',
};

export default async function SelectRolePage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    redirect('/');
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/?auth=login&auth_error=Please+sign+in+to+continue.');
  }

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

  // Never let an account that already has a locked role use this page to switch roles
  if (resolved.role) {
    redirect(getRoleHomePath(resolved.role));
  }

  const { role } = await searchParams;

  return (
    <main className="relative min-h-screen w-full flex items-center justify-center px-4 py-10 sm:px-6 sm:py-14 bg-[#F6F9FC] overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_60%_50%_at_18%_14%,rgba(37,99,235,0.08),transparent_70%),radial-gradient(ellipse_55%_45%_at_85%_86%,rgba(20,184,166,0.08),transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,rgba(23,43,77,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(23,43,77,0.045)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,black_35%,transparent_100%)]"
      />
      <SelectRoleCard
        email={user.email ?? 'your account'}
        initialRole={role === 'developer' ? 'developer' : 'client'}
      />
    </main>
  );
}
