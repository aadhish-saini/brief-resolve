import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';
import {
  createClerkScopedSupabaseClient,
  getActiveClerkUserId,
  readWorkspaceIdentity,
  resolveServerClerkLink,
} from '@/lib/auth/identity';
import { getRoleHomePath } from '@/lib/supabase/roles';

export const dynamic = 'force-dynamic';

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

  const activeClerkUserId = await getActiveClerkUserId();
  if (activeClerkUserId) {
    const link = await resolveServerClerkLink();
    if (link.status === 'linked') {
      if (link.accountStatus !== 'active') {
        redirect('/auth/select-role?status=account_unavailable');
      }
      if (link.role) {
        const clerkSupabase = await createClerkScopedSupabaseClient();
        if (clerkSupabase) {
          const identity = await readWorkspaceIdentity(clerkSupabase);
          if (identity.unavailable) {
            const status =
              identity.setupIssue === 'migration_required' ||
              identity.setupIssue === 'clerk_unconfigured'
                ? 'setup'
                : identity.setupIssue === 'jwt_rejected'
                ? 'auth_sync'
                : 'connection';
            redirect(`/auth/select-role?status=${status}`);
          }
          if (!identity.user) {
            redirect('/auth/select-role?status=auth_sync');
          }
        }
        redirect(getRoleHomePath(link.role));
      }
      redirect(role === 'developer' ? '/auth/select-role?role=developer' : '/auth/select-role');
    }
    if (link.status === 'unavailable') {
      const status =
        link.setupIssue === 'migration_required' || link.setupIssue === 'clerk_unconfigured'
          ? 'setup'
          : link.setupIssue === 'jwt_rejected'
          ? 'auth_sync'
          : 'connection';
      redirect(`/auth/select-role?status=${status}`);
    }
    redirect(role === 'developer' ? '/auth/select-role?role=developer' : '/auth/select-role');
  }

  return (
    <AuthModalProvider initialOpen initialMode="signup" initialRole={initialRole}>
      <Landing />
    </AuthModalProvider>
  );
}
