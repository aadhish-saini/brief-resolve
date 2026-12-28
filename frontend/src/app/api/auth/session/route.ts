import { NextResponse } from 'next/server';
import {
  getActiveClerkUserId,
  readWorkspaceIdentity,
  resolveServerClerkLink,
} from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { logServerEvent } from '@/lib/security/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

function sessionResponse(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

<<<<<<< HEAD
=======
function mapSetupIssueToStatus(
  setupIssue?: 'migration_required' | 'clerk_unconfigured' | 'jwt_rejected' | 'connection' | 'account_unavailable'
): string {
  if (setupIssue === 'migration_required' || setupIssue === 'clerk_unconfigured') return 'setup';
  if (setupIssue === 'jwt_rejected') return 'auth_sync';
  if (setupIssue === 'account_unavailable') return 'account_unavailable';
  return 'connection';
}

>>>>>>> c7c50de (Clerk auth role select fix)
/**
 * Server-side Clerk session inspection endpoint.
 * Distinguishes signed-out, new/unlinked, active linked, and workspace-unavailable states
 * without exposing secret keys or causing redirect loops.
 */
export async function GET() {
  if (!isClerkConfigured() || !isSupabaseConfigured()) {
    const clerkUserId = await getActiveClerkUserId();
    const signedIn = Boolean(clerkUserId);
<<<<<<< HEAD
    return sessionResponse(
      {
        configured: false,
        authenticated: signedIn,
        provider: signedIn ? 'clerk' : null,
        user: null,
        role: null,
        roleSource: 'unset',
        redirectPath: signedIn ? '/auth/select-role' : null,
      },
    );
=======
    return sessionResponse({
      configured: false,
      authenticated: signedIn,
      provider: signedIn ? 'clerk' : null,
      workspaceReady: false,
      setupIssue: !isClerkConfigured() ? 'clerk_unconfigured' : 'migration_required',
      user: null,
      role: null,
      roleSource: 'unset',
      redirectPath: signedIn ? '/auth/select-role?status=setup' : null,
    });
>>>>>>> c7c50de (Clerk auth role select fix)
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { user, provider, signedIn, unavailable, setupIssue } = await readWorkspaceIdentity(supabase);

    if (!signedIn) {
      return sessionResponse({
        configured: true,
        authenticated: false,
        provider: null,
        workspaceReady: true,
        user: null,
        role: null,
        roleSource: 'unset',
        redirectPath: null,
      });
    }

    if (unavailable) {
<<<<<<< HEAD
=======
      const serverLink = await resolveServerClerkLink();
      const status = mapSetupIssueToStatus(setupIssue);
>>>>>>> c7c50de (Clerk auth role select fix)
      return sessionResponse(
        {
          configured: true,
          authenticated: true,
          provider,
          workspaceReady: false,
          setupIssue,
          role: serverLink.status === 'linked' ? serverLink.role : null,
          redirectPath: `/auth/select-role?status=${status}`,
          error:
            setupIssue === 'jwt_rejected'
              ? 'Workspace authentication sync failed.'
              : 'Workspace identity is temporarily unavailable.',
        },
        503
      );
    }

    if (!user) {
<<<<<<< HEAD
      return sessionResponse(
        {
          configured: true,
          authenticated: signedIn,
          provider,
          user: null,
          role: null,
          roleSource: 'unset',
          redirectPath: signedIn ? '/auth/select-role' : null,
        },
      );
=======
      const serverLink = await resolveServerClerkLink();
      if (serverLink.status === 'linked') {
        if (serverLink.accountStatus !== 'active') {
          return sessionResponse({
            configured: true,
            authenticated: true,
            provider: 'clerk',
            workspaceReady: false,
            setupIssue: 'account_unavailable',
            user: null,
            role: serverLink.role,
            roleSource: serverLink.role ? 'profile' : 'unset',
            redirectPath: '/auth/select-role?status=account_unavailable',
          });
        }
        return sessionResponse(
          {
            configured: true,
            authenticated: true,
            provider: 'clerk',
            workspaceReady: false,
            setupIssue: 'jwt_rejected',
            user: { id: serverLink.profileId },
            role: serverLink.role,
            roleSource: serverLink.role ? 'profile' : 'unset',
            redirectPath: '/auth/select-role?status=auth_sync',
            error: 'Workspace authentication sync failed.',
          },
          503
        );
      }

      if (serverLink.status === 'unavailable') {
        const status = mapSetupIssueToStatus(serverLink.setupIssue);
        return sessionResponse(
          {
            configured: true,
            authenticated: true,
            provider: 'clerk',
            workspaceReady: false,
            setupIssue: serverLink.setupIssue,
            role: null,
            roleSource: 'unset',
            redirectPath: `/auth/select-role?status=${status}`,
            error: 'Workspace identity is temporarily unavailable.',
          },
          503
        );
      }

      return sessionResponse({
        configured: true,
        authenticated: true,
        provider: 'clerk',
        workspaceReady: true,
        user: null,
        role: null,
        roleSource: 'unset',
        redirectPath: '/auth/select-role',
      });
>>>>>>> c7c50de (Clerk auth role select fix)
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, email, full_name, avatar_url')
      .eq('user_id', user.id)
      .maybeSingle();

    if (profileError) {
      logServerEvent('error', 'SESSION_PROFILE_QUERY_FAILED', {
        code: profileError.code,
        message: profileError.message,
      });
      return sessionResponse(
        {
          configured: true,
          authenticated: true,
          provider: 'clerk',
          workspaceReady: false,
          setupIssue: 'connection',
          redirectPath: '/auth/select-role?status=connection',
          error: 'Could not load workspace profile.',
        },
        503
      );
    }

    const resolved = resolveAuthoritativeRole({
      profileRole: profile?.role,
      appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
      userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
      profileRowFound: Boolean(profile),
    });

<<<<<<< HEAD
    return sessionResponse(
      {
        configured: true,
        authenticated: true,
        provider: 'clerk',
        user: {
          id: user.id,
          email: profile?.email || user.email,
          fullName: profile?.full_name || user.user_metadata?.full_name || '',
          avatarUrl: profile?.avatar_url || user.user_metadata?.avatar_url || null,
        },
        role: resolved.role,
        roleSource: resolved.source,
        profileTableReady: !profileError,
        redirectPath: resolved.role ? getRoleHomePath(resolved.role) : null,
      },
    );
  } catch {
=======
    return sessionResponse({
      configured: true,
      authenticated: true,
      provider: 'clerk',
      workspaceReady: true,
      user: {
        id: user.id,
        email: profile?.email || user.email,
        fullName: profile?.full_name || user.user_metadata?.full_name || '',
        avatarUrl: profile?.avatar_url || user.user_metadata?.avatar_url || null,
      },
      role: resolved.role,
      roleSource: resolved.source,
      profileTableReady: true,
      redirectPath: resolved.role ? getRoleHomePath(resolved.role) : '/auth/select-role',
    });
  } catch (err) {
    logServerEvent('error', 'SESSION_ROUTE_EXCEPTION', {
      message: err instanceof Error ? err.message : 'Unable to validate session',
    });
>>>>>>> c7c50de (Clerk auth role select fix)
    return sessionResponse(
      {
        configured: true,
        authenticated: false,
        workspaceReady: false,
        error: 'Unable to validate session.',
      },
      500
    );
  }
}
