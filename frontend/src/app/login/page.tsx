import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthModalProvider } from '@/components/auth/AuthModalContext';
import Landing from '@/components/landing/replica/landing.jsx';
import { ClerkAuthScreen } from '@/components/auth/ClerkAuthScreen';
<<<<<<< HEAD
import { isClerkConfigured } from '@/lib/auth/provider';
=======
import {
  createClerkScopedSupabaseClient,
  getActiveClerkUserId,
  readWorkspaceIdentity,
  resolveServerClerkLink,
} from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { getRoleHomePath } from '@/lib/supabase/roles';

export const dynamic = 'force-dynamic';
>>>>>>> c7c50de (Clerk auth role select fix)

export const metadata: Metadata = {
  title: 'Welcome Back — BriefResolve',
  description: 'Sign in to continue to BriefResolve.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ verify?: string }> }) {
<<<<<<< HEAD
=======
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
      redirect('/auth/select-role');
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
    redirect('/auth/select-role');
  }

>>>>>>> c7c50de (Clerk auth role select fix)
  const { verify } = await searchParams;
  if (verify === 'required' && isClerkConfigured()) return <ClerkAuthScreen />;

  return (
    <AuthModalProvider initialOpen initialMode="login">
      <Landing />
    </AuthModalProvider>
  );
}
