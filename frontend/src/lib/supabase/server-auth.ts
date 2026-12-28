import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import {
  diagnoseNullActorForLinkedUser,
  readWorkspaceIdentity,
  resolveServerClerkLink,
} from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { logServerEvent } from '@/lib/security/errors';
import { isSupabaseConfigured } from './env';
import { createSupabaseServerClient } from './server';
import {
  getRoleHomePath,
  resolveAuthoritativeRole,
  type UserRole,
} from './roles';

export interface VerifiedSessionUser {
  userId: string;
  email: string | null;
  role: UserRole;
  roleSource: 'profile' | 'app_metadata' | 'user_metadata';
}

/**
 * Server Component guard used by `/client/layout.tsx` and `/developer/layout.tsx`.
 * Authenticates strictly via Clerk and authorizes against `public.profiles.role`.
 */
export async function requireRole(
  expectedRole: UserRole
): Promise<VerifiedSessionUser | null> {
  if (!isClerkConfigured()) {
    redirect(
      '/?auth=login&auth_error=Clerk+authentication+is+not+configured+yet.+Add+Clerk+keys+to+continue.'
    );
  }

  const session = await auth();
  if (!session.userId) {
    redirect('/?auth=login&auth_error=Please+sign+in+to+access+your+workspace.');
  }

  if (!isSupabaseConfigured()) {
    redirect('/auth/select-role?status=setup');
  }

  const supabase = await createSupabaseServerClient();
  const { user, unavailable, setupIssue, diagnosticCode } = await readWorkspaceIdentity(supabase);

  if (unavailable) {
    const status =
      setupIssue === 'migration_required' || setupIssue === 'clerk_unconfigured'
        ? 'setup'
        : setupIssue === 'jwt_rejected'
        ? 'auth_sync'
        : 'connection';
    logServerEvent('warn', 'REQUIRE_ROLE_WORKSPACE_UNAVAILABLE', {
      expectedRole,
      setupIssue,
      diagnosticCode,
      status,
    });
    const codeParam = diagnosticCode ? `&code=${encodeURIComponent(diagnosticCode)}` : '';
    redirect(`/auth/select-role?status=${status}${codeParam}`);
  }

  if (!user) {
    const link = await resolveServerClerkLink();
    if (link.status === 'linked') {
      if (link.accountStatus !== 'active') {
        redirect('/auth/select-role?status=account_unavailable');
      }
      const diagCode =
        diagnosticCode ||
        (await diagnoseNullActorForLinkedUser({ linkedProfileId: link.profileId }));
      logServerEvent('warn', 'REQUIRE_ROLE_ISSUER_OR_TOKEN_MISMATCH', {
        expectedRole,
        diagCode,
        hasRole: Boolean(link.role),
      });
      redirect(`/auth/select-role?status=auth_sync&code=${encodeURIComponent(diagCode)}`);
    }
    if (link.status === 'unavailable') {
      const status =
        link.setupIssue === 'migration_required' || link.setupIssue === 'clerk_unconfigured'
          ? 'setup'
          : link.setupIssue === 'jwt_rejected'
          ? 'auth_sync'
          : 'connection';
      redirect(`/auth/select-role?status=${status}&code=${encodeURIComponent(link.diagnosticCode)}`);
    }
    redirect('/auth/select-role');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (profileError) {
    logServerEvent('error', 'REQUIRE_ROLE_PROFILE_QUERY_FAILED', {
      expectedRole,
      code: profileError.code,
      message: profileError.message,
    });
    redirect('/auth/select-role?status=connection');
  }

  const resolved = resolveAuthoritativeRole({
    profileRole: profile?.role,
    appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
    userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
    profileRowFound: Boolean(profile),
  });

  if (!resolved.role || resolved.source === 'unset') {
    redirect('/auth/select-role');
  }

  if (resolved.role !== expectedRole) {
    redirect(getRoleHomePath(resolved.role));
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    role: resolved.role,
    roleSource: resolved.source,
  };
}
