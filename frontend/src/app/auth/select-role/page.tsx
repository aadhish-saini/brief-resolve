import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { currentUser } from '@clerk/nextjs/server';
import { getActiveClerkUserId, readWorkspaceIdentity } from '@/lib/auth/identity';
import { SelectRoleCard } from '@/components/auth/SelectRoleCard';
import { isSupabaseAdminConfigured, isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

export const metadata: Metadata = {
  title: 'Choose Your Role — BriefResolve',
  description: 'Select Client or Developer to finish setting up your BriefResolve account.',
};

export default async function SelectRolePage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; link?: string }>;
}) {
  const activeClerkUserId = await getActiveClerkUserId();

  if (!activeClerkUserId) {
    redirect('/?auth=login&auth_error=Please+sign+in+to+continue.');
  }

  if (!isSupabaseConfigured()) {
    return <SetupUnavailable reason="setup" />;
  }

  const supabase = await createSupabaseServerClient();
  const { user, unavailable, setupIssue } = await readWorkspaceIdentity(supabase);

  if (unavailable) {
    return <SetupUnavailable reason={setupIssue === 'migration_required' || setupIssue === 'clerk_unconfigured' ? 'setup' : 'connection'} />;
  }

  const { data: profile, error: profileError } = user
    ? await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle()
    : { data: null, error: null };

  if (profileError) return <SetupUnavailable />;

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

  if (!isSupabaseAdminConfigured()) {
    return <SetupUnavailable reason="server-key" />;
  }

  const clerkEmail = (await currentUser())?.primaryEmailAddress?.emailAddress;
  const { role, link } = await searchParams;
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
        email={clerkEmail || user?.email || 'your account'}
        initialRole={role === 'developer' ? 'developer' : 'client'}
        initialLinkRequired={link === 'required'}
      />
    </main>
  );
}

const workspaceMessages = {
  'server-key': 'You’re signed in. Workspace setup needs the project administrator to configure the server’s database key.',
  setup: 'You’re signed in. The team needs to finish configuring the project database before you can open a workspace.',
  connection: 'You’re signed in. BriefResolve could not load your workspace. Try opening it again in a moment.',
};

function SetupUnavailable({ reason = 'connection' }: { reason?: keyof typeof workspaceMessages }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold">{reason === 'connection' ? 'Workspace temporarily unavailable' : 'Workspace setup is incomplete'}</h1>
        <p className="mt-3 text-slate-600">{workspaceMessages[reason]}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-x-5 text-sm font-semibold text-blue-800">
          <a href="/auth/select-role" className="inline-flex min-h-11 items-center hover:underline">Retry workspace</a>
          <Link href="/help" className="inline-flex min-h-11 items-center hover:underline">Get help</Link>
          <Link href="/" className="inline-flex min-h-11 items-center hover:underline">Back to BriefResolve</Link>
        </div>
      </div>
    </main>
  );
}
