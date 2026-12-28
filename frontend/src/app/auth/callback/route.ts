import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { persistInitialRoleForUser } from '@/lib/supabase/server-auth';
import {
  getRoleHomePath,
  isValidRole,
  resolveAuthoritativeRole,
  type UserRole,
} from '@/lib/supabase/roles';

const OAUTH_ROLE_COOKIE = 'br_oauth_role';
const OAUTH_INTENT_COOKIE = 'br_oauth_intent';

function getSafeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
    return null;
  }
  return raw;
}

function resolveRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  if (forwardedHost && !forwardedHost.includes('/') && !forwardedHost.includes('\\')) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

function redirectAndClearOAuthCookies(targetUrl: URL): NextResponse {
  const response = NextResponse.redirect(targetUrl);
  response.cookies.set(OAUTH_ROLE_COOKIE, '', { path: '/', maxAge: 0 });
  response.cookies.set(OAUTH_INTENT_COOKIE, '', { path: '/', maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = resolveRequestOrigin(request);
  const code = searchParams.get('code');
  const safeNext = getSafeNextPath(searchParams.get('next'));

  // Prefer the HttpOnly server-set cookie (immune to URL stripping & tampering)
  const cookieRoleRaw = request.cookies.get(OAUTH_ROLE_COOKIE)?.value;
  const cookieIntent = request.cookies.get(OAUTH_INTENT_COOKIE)?.value;
  const queryRoleRaw = searchParams.get('role');
  const selectedRole: UserRole | null = isValidRole(cookieRoleRaw)
    ? cookieRoleRaw
    : isValidRole(queryRoleRaw)
    ? queryRoleRaw
    : null;
  const intent = cookieIntent || searchParams.get('intent'); // 'login' | 'signup' | null

  const providerError = searchParams.get('error');
  const providerErrorDesc = searchParams.get('error_description');
  if (providerError) {
    if (safeNext === '/reset-password') {
      const resetErrUrl = new URL('/reset-password', origin);
      resetErrUrl.searchParams.set('mode', 'recovery');
      resetErrUrl.searchParams.set('error', providerError);
      if (providerErrorDesc) {
        resetErrUrl.searchParams.set('error_description', providerErrorDesc);
      }
      return redirectAndClearOAuthCookies(resetErrUrl);
    }

    const message =
      providerError === 'access_denied'
        ? 'Authentication was cancelled. You can try again anytime.'
        : providerErrorDesc || 'Authentication failed. Please try again.';
    const redirectUrl = new URL('/', origin);
    redirectUrl.searchParams.set('auth', intent === 'signup' ? 'signup' : 'login');
    redirectUrl.searchParams.set('auth_error', message);
    return redirectAndClearOAuthCookies(redirectUrl);
  }

  if (!code) {
    if (safeNext === '/reset-password') {
      const resetErrUrl = new URL('/reset-password', origin);
      resetErrUrl.searchParams.set('mode', 'recovery');
      resetErrUrl.searchParams.set('error', 'missing_code');
      resetErrUrl.searchParams.set(
        'error_description',
        'This password reset link is incomplete or expired. Please request a new reset link.'
      );
      return redirectAndClearOAuthCookies(resetErrUrl);
    }
    const redirectUrl = new URL('/', origin);
    redirectUrl.searchParams.set('auth', 'login');
    redirectUrl.searchParams.set('auth_error', 'Missing authorization code from OAuth provider.');
    return redirectAndClearOAuthCookies(redirectUrl);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      if (safeNext === '/reset-password') {
        const resetErrUrl = new URL('/reset-password', origin);
        resetErrUrl.searchParams.set('mode', 'recovery');
        resetErrUrl.searchParams.set('error', 'invalid_token');
        resetErrUrl.searchParams.set(
          'error_description',
          error.message || 'This password reset link is invalid or has expired.'
        );
        return redirectAndClearOAuthCookies(resetErrUrl);
      }
      const redirectUrl = new URL('/', origin);
      redirectUrl.searchParams.set('auth', 'login');
      redirectUrl.searchParams.set(
        'auth_error',
        error.message || 'Could not complete authentication session.'
      );
      return redirectAndClearOAuthCookies(redirectUrl);
    }

    if (safeNext === '/reset-password') {
      return redirectAndClearOAuthCookies(
        new URL('/reset-password?mode=recovery', origin)
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const redirectUrl = new URL('/', origin);
      redirectUrl.searchParams.set('auth', 'login');
      redirectUrl.searchParams.set('auth_error', 'Could not verify your authenticated session.');
      return redirectAndClearOAuthCookies(redirectUrl);
    }

    // 1. Check whether this account ALREADY has an authoritative saved role
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    const profileRowFound = Boolean(profile) && !profileError;
    const resolved = resolveAuthoritativeRole({
      profileRole: profile?.role,
      appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
      userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
      profileRowFound,
    });

    // Existing account with a saved role: ALWAYS respect database role (never overwrite!)
    if (resolved.role) {
      return redirectAndClearOAuthCookies(
        new URL(getRoleHomePath(resolved.role), origin)
      );
    }

    // 2. Brand-new user with no saved role yet: persist pre-selected role ONLY if explicitly chosen during signup
    if (intent === 'signup' && selectedRole) {
      const persisted = await persistInitialRoleForUser(supabase, user, selectedRole);
      if (persisted.ok) {
        return redirectAndClearOAuthCookies(
          new URL(getRoleHomePath(persisted.role), origin)
        );
      }
    }

    // 3. Otherwise show explicit role selection screen
    const selectUrl = new URL('/auth/select-role', origin);
    if (selectedRole) {
      selectUrl.searchParams.set('role', selectedRole);
    }
    return redirectAndClearOAuthCookies(selectUrl);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected authentication error.';
    const redirectUrl = new URL('/', origin);
    redirectUrl.searchParams.set('auth', 'login');
    redirectUrl.searchParams.set('auth_error', message);
    return redirectAndClearOAuthCookies(redirectUrl);
  }
}
