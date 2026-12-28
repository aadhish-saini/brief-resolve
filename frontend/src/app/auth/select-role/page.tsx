import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { currentUser } from '@clerk/nextjs/server';
import {
  diagnoseNullActorForLinkedUser,
  getActiveClerkUserId,
  readWorkspaceIdentity,
  resolveServerClerkLink,
  sanitizeDiagnosticCode,
  type AuthDiagnosticCode,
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
  searchParams: Promise<{ role?: string; link?: string; status?: string; code?: string }>;
}) {
  const activeClerkUserId = await getActiveClerkUserId();

  if (!activeClerkUserId) {
    redirect('/?auth=login&auth_error=Please+sign+in+to+continue.');
  }

  if (!isSupabaseConfigured()) {
    return <SetupUnavailable reason="setup" />;
  }

  const { role, link, status, code } = await searchParams;
  const safeCode = sanitizeDiagnosticCode(code);

  // Older auth redirects did not include a reference code. Recheck those sessions
  // so a stale link can recover or show the current failure.
  if (isKnownStatusReason(status) && (status !== 'auth_sync' || safeCode)) {
    return <SetupUnavailable reason={status} diagnosticCode={safeCode} />;
  }

  const supabase = await createSupabaseServerClient();
  const { user, unavailable, setupIssue, diagnosticCode } = await readWorkspaceIdentity(supabase);

  if (unavailable) {
    const reason: keyof typeof workspaceMessages =
      setupIssue === 'migration_required' || setupIssue === 'clerk_unconfigured'
        ? 'setup'
        : setupIssue === 'jwt_rejected'
        ? 'auth_sync'
        : 'connection';
    return <SetupUnavailable reason={reason} diagnosticCode={diagnosticCode} />;
  }

  if (!user) {
    // Double-check via primary DB service-role lookup so existing users or DB errors
    // are never mistaken for new users without a role.
    const serverLink = await resolveServerClerkLink();
    if (serverLink.status === 'linked') {
      if (serverLink.accountStatus !== 'active') {
        return <SetupUnavailable reason="account_unavailable" />;
      }
      const diagCode =
        diagnosticCode ||
        (await diagnoseNullActorForLinkedUser({ linkedProfileId: serverLink.profileId }));
      logServerEvent('warn', 'SELECT_ROLE_LINKED_BUT_ACTOR_NULL', {
        diagCode,
        hasRole: Boolean(serverLink.role),
      });
      return <SetupUnavailable reason="auth_sync" diagnosticCode={diagCode} />;
    }
    if (serverLink.status === 'unavailable') {
      const reason: keyof typeof workspaceMessages =
        serverLink.setupIssue === 'migration_required' ||
        serverLink.setupIssue === 'clerk_unconfigured'
          ? 'setup'
          : serverLink.setupIssue === 'jwt_rejected'
          ? 'auth_sync'
          : 'connection';
      return <SetupUnavailable reason={reason} diagnosticCode={serverLink.diagnosticCode} />;
    }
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
};

const diagnosticMessages: Partial<Record<AuthDiagnosticCode, string>> = {
  AUTH_ROLE_CLAIM_MISSING:
    'Enable the Supabase integration in the production Clerk instance. Sign out and sign in again so Clerk issues a session with the database access role.',
  AUTH_ISSUER_MISSING:
    'This Clerk session is missing its issuer. Sign out and sign in again to start a fresh session.',
  AUTH_JWT_REJECTED:
    'Supabase rejected the Clerk session. Ask the project administrator to verify the session issuer in Supabase Third-Party Auth.',
  AUTH_ACTOR_NULL_LINKED:
    'This account has a saved workspace profile. Ask the project administrator to apply the Clerk identity resilience migration so Supabase can resolve it.',
  AUTH_RLS_DENIED:
    'Supabase denied access to the workspace. Ask the project administrator to verify the authenticated grants and Clerk identity migrations.',
  AUTH_TOKEN_MISSING: 'Sign out and sign in again to start a fresh Clerk session.',
  AUTH_TOKEN_EXPIRED: 'Sign out and sign in again to refresh your Clerk session.',
};

function SetupUnavailable({
  reason = 'connection',
  diagnosticCode,
}: {
  reason?: keyof typeof workspaceMessages;
  diagnosticCode?: AuthDiagnosticCode;
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F6F9FC] px-4 py-10">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold text-[#172B4D]">{workspaceTitles[reason]}</h1>
        <p className="mt-3 text-slate-600">
          {(diagnosticCode && diagnosticMessages[diagnosticCode]) || workspaceMessages[reason]}
        </p>
        {diagnosticCode && (
          <p className="mt-2 font-mono text-xs text-slate-400">Reference: {diagnosticCode}</p>
        )}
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
        </div>
      </div>
    </main>
  );
}
