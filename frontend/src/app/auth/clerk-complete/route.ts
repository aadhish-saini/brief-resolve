import { auth } from '@clerk/nextjs/server';
import { NextResponse, type NextRequest } from 'next/server';
import { assignClerkRole } from '@/lib/auth/clerk-onboarding';
import {
  createClerkScopedSupabaseClient,
  diagnoseNullActorForLinkedUser,
  readWorkspaceIdentity,
  resolveServerClerkLink,
} from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { logServerEvent } from '@/lib/security/errors';
import { getRoleHomePath, isValidRole } from '@/lib/supabase/roles';

const OAUTH_ROLE_COOKIE = 'br_oauth_role';
const OAUTH_INTENT_COOKIE = 'br_oauth_intent';

function redirectAndClear(targetUrl: URL): NextResponse {
  const response = NextResponse.redirect(targetUrl);
  response.cookies.set(OAUTH_ROLE_COOKIE, '', { path: '/', maxAge: 0 });
  response.cookies.set(OAUTH_INTENT_COOKIE, '', { path: '/', maxAge: 0 });
  return response;
}

function mapSetupIssueToStatus(
  setupIssue?: 'migration_required' | 'clerk_unconfigured' | 'jwt_rejected' | 'connection' | 'account_unavailable'
): string {
  if (setupIssue === 'migration_required' || setupIssue === 'clerk_unconfigured') return 'setup';
  if (setupIssue === 'jwt_rejected') return 'auth_sync';
  if (setupIssue === 'account_unavailable') return 'account_unavailable';
  return 'connection';
}

/**
 * Post-Clerk-OAuth server completion route for both Google and GitHub sign-in:
 * 1. Verifies an active Clerk session exists.
 * 2. Resolves the user's linked canonical profile via the server-only Clerk link RPC
 *    so existing users go directly to their dashboard (and never see role selection again).
 * 3. For genuinely new users:
 *    - If they arrived from Sign Up with an explicit pre-selected role cookie, binds it once.
 *    - If they arrived from Sign In (or without a role cookie), routes to `/auth/select-role`.
 * 4. Routes incomplete workspace configuration or account-link collisions explicitly to
 *    `/auth/select-role` with the exact status (never looping or throwing "already signed in").
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;

  if (!isClerkConfigured()) {
    const errUrl = new URL('/login', origin);
    errUrl.searchParams.set('auth_error', 'Authentication via Clerk is not configured.');
    return redirectAndClear(errUrl);
  }

  const session = await auth();
  if (!session.userId) {
    const errUrl = new URL('/', origin);
    errUrl.searchParams.set('auth', 'login');
    errUrl.searchParams.set(
      'auth_error',
      'Sign-in was cancelled or could not be completed. Please try again.'
    );
    return redirectAndClear(errUrl);
  }

  // 1. Check whether this Clerk identity is already linked (primary DB via service-role RPC)
  const link = await resolveServerClerkLink();
  if (link.status === 'linked') {
    if (link.accountStatus !== 'active') {
      const url = new URL('/auth/select-role', origin);
      url.searchParams.set('status', 'account_unavailable');
      return redirectAndClear(url);
    }

    if (link.role) {
      // Verify the Clerk-JWT path will succeed before redirecting to avoid a bounce loop
      const clerkSupabase = await createClerkScopedSupabaseClient();
      if (clerkSupabase) {
        const identity = await readWorkspaceIdentity(clerkSupabase);
        if (identity.unavailable) {
          logServerEvent('warn', 'CLERK_COMPLETE_LINKED_BUT_JWT_FAILED', {
            setupIssue: identity.setupIssue,
            diagnosticCode: identity.diagnosticCode,
          });
          const url = new URL('/auth/select-role', origin);
          url.searchParams.set('status', mapSetupIssueToStatus(identity.setupIssue));
          if (identity.diagnosticCode) url.searchParams.set('code', identity.diagnosticCode);
          return redirectAndClear(url);
        }
        if (!identity.user) {
          const diagCode =
            identity.diagnosticCode ||
            (await diagnoseNullActorForLinkedUser({ linkedProfileId: link.profileId }));
          logServerEvent('warn', 'CLERK_COMPLETE_LINKED_BUT_ACTOR_NULL', { diagCode });
          const url = new URL('/auth/select-role', origin);
          url.searchParams.set('status', 'auth_sync');
          url.searchParams.set('code', diagCode);
          return redirectAndClear(url);
        }
      }
      return redirectAndClear(new URL(getRoleHomePath(link.role), origin));
    }

    return redirectAndClear(new URL('/auth/select-role', origin));
  }

  if (link.status === 'unavailable') {
    logServerEvent('error', 'CLERK_COMPLETE_LINK_UNAVAILABLE', {
      setupIssue: link.setupIssue,
      diagnosticCode: link.diagnosticCode,
    });
    const url = new URL('/auth/select-role', origin);
    url.searchParams.set('status', mapSetupIssueToStatus(link.setupIssue));
    url.searchParams.set('code', link.diagnosticCode);
    return redirectAndClear(url);
  }

  // 2. Genuinely new user (unlinked): bind pre-selected role ONLY for explicit Sign Up flow
  const cookieRole = request.cookies.get(OAUTH_ROLE_COOKIE)?.value;
  const cookieIntent = request.cookies.get(OAUTH_INTENT_COOKIE)?.value;

  if (cookieIntent === 'signup' && isValidRole(cookieRole)) {
    const res = await assignClerkRole(cookieRole);
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      redirectPath?: string;
      requiresAccountLink?: boolean;
      error?: string;
    };

    if (res.ok && payload.ok && payload.redirectPath) {
      const clerkSupabase = await createClerkScopedSupabaseClient();
      if (clerkSupabase) {
        const identity = await readWorkspaceIdentity(clerkSupabase);
        if (identity.unavailable || !identity.user) {
          const diagCode =
            identity.diagnosticCode ||
            (!identity.user ? await diagnoseNullActorForLinkedUser() : undefined);
          logServerEvent('warn', 'CLERK_COMPLETE_ASSIGNED_BUT_JWT_FAILED', {
            setupIssue: identity.setupIssue,
            diagnosticCode: diagCode,
            actorMissing: !identity.user,
          });
          const url = new URL('/auth/select-role', origin);
          url.searchParams.set(
            'status',
            identity.unavailable ? mapSetupIssueToStatus(identity.setupIssue) : 'auth_sync'
          );
          if (diagCode) url.searchParams.set('code', diagCode);
          return redirectAndClear(url);
        }
      }
      return redirectAndClear(new URL(payload.redirectPath, origin));
    }

    if (payload.requiresAccountLink) {
      const linkUrl = new URL('/auth/select-role', origin);
      linkUrl.searchParams.set('role', cookieRole);
      linkUrl.searchParams.set('link', 'required');
      return redirectAndClear(linkUrl);
    }

    if (payload.redirectPath?.startsWith('/auth/select-role?status=')) {
      return redirectAndClear(new URL(payload.redirectPath, origin));
    }

    logServerEvent('warn', 'CLERK_COMPLETE_AUTO_ASSIGN_FAILED', {
      status: res.status,
      error: payload.error,
    });
    const selectUrl = new URL('/auth/select-role', origin);
    selectUrl.searchParams.set('role', cookieRole);
    return redirectAndClear(selectUrl);
  }

  // 3. No explicit signup role cookie (or new user arriving via Sign In) -> explicit role selection
  const selectUrl = new URL('/auth/select-role', origin);
  if (isValidRole(cookieRole)) {
    selectUrl.searchParams.set('role', cookieRole);
  }
  return redirectAndClear(selectUrl);
}
