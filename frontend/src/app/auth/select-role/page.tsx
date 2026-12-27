import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { auth, currentUser } from '@clerk/nextjs/server';
import { readWorkspaceIdentity } from '@/lib/auth/identity';
import { usesClerk } from '@/lib/auth/provider';
import { SelectRoleCard } from '@/components/auth/SelectRoleCard';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

export const metadata: Metadata = {
  title: 'Choose Your Role — BriefResolve',
  description: 'Select Client or Developer to finish setting up your BriefResolve account.',
};

export default async function SelectRolePage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  if (!isSupabaseConfigured()) {
    if (usesClerk()) {
      if (!(await auth()).userId) redirect('/login');
      return <SetupUnavailable />;
    }
    redirect('/');
  }

  const supabase = await createSupabaseServerClient();
  const { user, signedIn, unavailable } = await readWorkspaceIdentity(supabase);

  if (unavailable) return <SetupUnavailable />;
  if (!signedIn) {
    if (usesClerk()) redirect('/login');
    redirect('/?auth=login&auth_error=Please+sign+in+to+continue.');
  }

  const { data: profile, error: profileError } = user ? await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle() : { data: null, error: null };
  if (profileError && usesClerk()) return <SetupUnavailable />;

  const resolved = resolveAuthoritativeRole({
    profileRole: profile?.role,
    appMetadata: user?.app_metadata,
    userMetadata: user?.user_metadata,
    profileRowFound: Boolean(profile) && !profileError,
  });

  // Never let an account that already has a locked role use this page to switch roles
  if (resolved.role) {
    redirect(getRoleHomePath(resolved.role));
  }

  const clerkEmail = usesClerk() ? (await currentUser())?.primaryEmailAddress?.emailAddress : null;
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
      <SelectRoleCard email={clerkEmail || user?.email || 'your account'} initialRole={role === 'developer' ? 'developer' : 'client'} />
    </main>
  );
}

function SetupUnavailable() {
  return <main className="min-h-screen grid place-items-center p-6"><div className="max-w-md text-center rounded-2xl bg-white p-8 shadow-sm">
    <h1 className="text-2xl font-semibold">Workspace temporarily unavailable</h1>
    <p className="mt-3 text-slate-600">Account setup could not connect to BriefResolve. Please retry in a moment.</p>
    <Link href="/" className="mt-4 inline-block text-blue-700 underline">Back to BriefResolve</Link>
  </div></main>;
}
