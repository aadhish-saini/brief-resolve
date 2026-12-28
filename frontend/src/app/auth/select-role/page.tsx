import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { currentUser } from '@clerk/nextjs/server';
import {
  getActiveClerkUserId,
  readWorkspaceIdentity,
  resolveServerClerkLink,
} from '@/lib/auth/identity';
import { SelectRoleCard } from '@/components/auth/SelectRoleCard';
import { SignOutActionButton } from '@/components/auth/SignOutActionButton';
import { logServerEvent } from '@/lib/security/errors';
import { isSupabaseAdminConfigured, isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Choose Your Role — BriefResolve',
  description: 'Select Client or Developer to finish setting up your BriefResolve account.',
};

function isKnownStatusReason(value: string | undefined): value is keyof typeof workspaceMessages {
  return (
    value === 'server-key' ||
    value === 'setup' ||
    value === 'auth_sync' ||
    value === 'account_unavailable' ||
    value === 'connection'
  );
}

export default async function SelectRolePage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; link?: string; status?: string }>;
}) {
  const activeClerkUserId = await getActiveClerkUserId();

  if (!activeClerkUserId) {
    redirect('/?auth=login&auth_error=Please+sign+in+to+continue.');
  }

  if (!isSupabaseConfigured()) {
    return <SetupUnavailable reason="setup" />;
<<<<<<< HEAD
=======
  }

  const { role, link, status } = await searchParams;

  // Prevent redirect loops when a workspace guard or callback explicitly reports an error status.
  // Clicking "Retry workspace" reloads `/auth/select-role` without `?status=...` to re-run checks.
  if (isKnownStatusReason(status)) {
    return <SetupUnavailable reason={status} />;
>>>>>>> c7c50de (Clerk auth role select fix)
  }

  const supabase = await createSupabaseServerClient();
  const { user, unavailable, setupIssue } = await readWorkspaceIdentity(supabase);

  if (unavailable) {
<<<<<<< HEAD
    return <SetupUnavailable reason={setupIssue === 'migration_required' || setupIssue === 'clerk_unconfigured' ? 'setup' : 'connection'} />;
=======
    const reason: keyof typeof workspaceMessages =
      setupIssue === 'migration_required' || setupIssue === 'clerk_unconfigured'
        ? 'setup'
        : setupIssue === 'jwt_rejected'
        ? 'auth_sync'
        : 'connection';
    return <SetupUnavailable reason={reason} />;
  }

  if (!user) {
    // Double-check via primary DB service-role lookup so existing users or DB errors
    // are never mistaken for new users without a role.
    const serverLink = await resolveServerClerkLink();
    if (serverLink.status === 'linked') {
      if (serverLink.accountStatus !== 'active') {
        return <SetupUnavailable reason="account_unavailable" />;
      }
      logServerEvent('warn', 'SELECT_ROLE_LINKED_BUT_ACTOR_NULL', {
        hasRole: Boolean(serverLink.role),
      });
      return <SetupUnavailable reason="auth_sync" />;
    }
    if (serverLink.status === 'unavailable') {
      const reason: keyof typeof workspaceMessages =
        serverLink.setupIssue === 'migration_required' ||
        serverLink.setupIssue === 'clerk_unconfigured'
          ? 'setup'
          : serverLink.setupIssue === 'jwt_rejected'
          ? 'auth_sync'
          : 'connection';
      return <SetupUnavailable reason={reason} />;
    }
>>>>>>> c7c50de (Clerk auth role select fix)
  }

  const { data: profile, error: profileError } = user
    ? await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle()
    : { data: null, error: null };

  if (profileError) {
    logServerEvent('error', 'SELECT_ROLE_PROFILE_QUERY_FAILED', {
      code: profileError.code,
      message: profileError.message,
    });
    return <SetupUnavailable reason="connection" />;
  }

  const resolved = resolveAuthoritativeRole({
    profileRole: profile?.role,
    appMetadata: user?.app_metadata,
    userMetadata: user?.user_metadata,
    profileRowFound: Boolean(profile),
  });

  // Never let an account that already has a locked role use this page to switch roles
  if (resolved.role) {
    redirect(getRoleHomePath(resolved.role));
  }

  if (!isSupabaseAdminConfigured()) {
    return <SetupUnavailable reason="server-key" />;
  }

  const clerkEmail = (await currentUser())?.primaryEmailAddress?.emailAddress;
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

<<<<<<< HEAD
const workspaceMessages = {
  'server-key': 'You’re signed in. Workspace setup needs the project administrator to configure the server’s database key.',
  setup: 'You’re signed in. The team needs to finish configuring the project database before you can open a workspace.',
  connection: 'You’re signed in. BriefResolve could not load your workspace. Try opening it again in a moment.',
=======
const workspaceTitles = {
  'server-key': 'Workspace setup is incomplete',
  setup: 'Workspace setup is incomplete',
  auth_sync: 'Workspace connection needs attention',
  account_unavailable: 'Account unavailable',
  connection: 'Workspace temporarily unavailable',
};

const workspaceMessages = {
  'server-key':
    'You’re signed in. Workspace setup needs the project administrator to configure the server’s database key.',
  setup:
    'You’re signed in. The team needs to finish configuring the project database before you can open a workspace.',
  auth_sync:
    'You’re signed in, but BriefResolve could not verify your database session. Confirm Clerk Third-Party Auth is enabled in Supabase with the matching Clerk issuer, then retry.',
  account_unavailable:
    'This BriefResolve account is currently unavailable or suspended. Contact support or sign in with a different account.',
  connection:
    'You’re signed in. BriefResolve could not load your workspace. Try opening it again in a moment.',
>>>>>>> c7c50de (Clerk auth role select fix)
};

function SetupUnavailable({ reason = 'connection' }: { reason?: keyof typeof workspaceMessages }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F6F9FC] px-4 py-10">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
<<<<<<< HEAD
        <h1 className="text-2xl font-semibold">{reason === 'connection' ? 'Workspace temporarily unavailable' : 'Workspace setup is incomplete'}</h1>
        <p className="mt-3 text-slate-600">{workspaceMessages[reason]}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-x-5 text-sm font-semibold text-blue-800">
          <a href="/auth/select-role" className="inline-flex min-h-11 items-center hover:underline">Retry workspace</a>
          <Link href="/help" className="inline-flex min-h-11 items-center hover:underline">Get help</Link>
          <Link href="/" className="inline-flex min-h-11 items-center hover:underline">Back to BriefResolve</Link>
=======
        <h1 className="text-2xl font-semibold text-[#172B4D]">{workspaceTitles[reason]}</h1>
        <p className="mt-3 text-slate-600">{workspaceMessages[reason]}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-semibold text-blue-800">
          <a href="/auth/select-role" className="inline-flex min-h-11 items-center hover:underline">
            Retry workspace
          </a>
          <Link href="/help" className="inline-flex min-h-11 items-center hover:underline">
            Get help
          </Link>
          <Link href="/?from=workspace-error" className="inline-flex min-h-11 items-center hover:underline">
            Back to BriefResolve
          </Link>
        </div>
        <div className="mt-2 border-t border-slate-100 pt-2">
          <SignOutActionButton />
>>>>>>> c7c50de (Clerk auth role select fix)
        </div>
      </div>
    </main>
  );
}
