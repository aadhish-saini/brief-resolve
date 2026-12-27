import { auth } from '@clerk/nextjs/server';
import { NextResponse, type NextRequest } from 'next/server';
import { assignClerkRole } from '@/lib/auth/clerk-onboarding';
import { createClerkScopedSupabaseClient } from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { getRoleHomePath, isValidRole } from '@/lib/supabase/roles';

const OAUTH_ROLE_COOKIE = 'br_oauth_role';
const OAUTH_INTENT_COOKIE = 'br_oauth_intent';

function redirectAndClear(targetUrl: URL): NextResponse {
  const response = NextResponse.redirect(targetUrl);
  response.cookies.set(OAUTH_ROLE_COOKIE, '', { path: '/', maxAge: 0 });
  response.cookies.set(OAUTH_INTENT_COOKIE, '', { path: '/', maxAge: 0 });
  return response;
}

/**
 * Post-Clerk-OAuth server completion route for Google sign-in:
 * 1. Verifies an active Clerk session exists.
 * 2. If already mapped in `clerk_identities`, routes directly to the saved role's dashboard.
 * 3. Otherwise binds the pre-selected `br_oauth_role` cookie via `assignClerkRole()`.
 * 4. Routes incomplete onboarding or existing-email account linking explicitly to `/auth/select-role`.
 */
export async function GET(request: NextRequest) {
  const { origin } = new URL(request.url);

  if (!isClerkConfigured()) {
    const errUrl = new URL('/login', origin);
    errUrl.searchParams.set('auth_error', 'Google authentication via Clerk is not configured.');
    return redirectAndClear(errUrl);
  }

  const session = await auth();
  if (!session.userId) {
    const errUrl = new URL('/', origin);
    errUrl.searchParams.set('auth', 'login');
    errUrl.searchParams.set(
      'auth_error',
      'Google sign-in was cancelled or could not be completed. Please try again.'
    );
    return redirectAndClear(errUrl);
  }

  // 1. Check whether this Clerk identity is already linked to a canonical profile
  const clerkSupabase = await createClerkScopedSupabaseClient();
  if (clerkSupabase) {
    const { data: profileId } = await clerkSupabase.rpc('briefresolve_actor_id');
    if (typeof profileId === 'string') {
      const { data: profile } = await clerkSupabase
        .from('profiles')
        .select('role')
        .eq('user_id', profileId)
        .maybeSingle();

      if (isValidRole(profile?.role)) {
        return redirectAndClear(new URL(getRoleHomePath(profile.role), origin));
      }
    }
  }

  // 2. First-time Google sign-in: bind the pre-selected role cookie if present
  const cookieRole = request.cookies.get(OAUTH_ROLE_COOKIE)?.value;
  if (isValidRole(cookieRole)) {
    const res = await assignClerkRole(cookieRole);
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      redirectPath?: string;
      requiresAccountLink?: boolean;
    };

    if (res.ok && payload.ok && payload.redirectPath) {
      return redirectAndClear(new URL(payload.redirectPath, origin));
    }

    if (payload.requiresAccountLink) {
      const linkUrl = new URL('/auth/select-role', origin);
      linkUrl.searchParams.set('role', cookieRole);
      linkUrl.searchParams.set('link', 'required');
      return redirectAndClear(linkUrl);
    }

    const selectUrl = new URL('/auth/select-role', origin);
    selectUrl.searchParams.set('role', cookieRole);
    return redirectAndClear(selectUrl);
  }

  // 3. No pre-selected cookie role -> explicit onboarding screen (never bounces back to landing)
  return redirectAndClear(new URL('/auth/select-role', origin));
}
