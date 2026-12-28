import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabasePublicConfig } from './env';
import { getRoleHomePath, resolveAuthoritativeRole } from './roles';

const CLIENT_PREFIXES = ['/client'];
const DEVELOPER_PREFIXES = ['/developer'];
const SHARED_PROTECTED = ['/dashboard', '/projects'];

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Conversation API routes authenticate directly via requireApiAuth();
  // skipping middleware getUser() eliminates a duplicate Auth round-trip per message.
  if (pathname.startsWith('/api/conversations')) {
    return NextResponse.next({ request });
  }

  const config = getSupabasePublicConfig();

  // Allow local UI preview only when public Supabase env vars are absent or placeholders
  if (!config) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always call getUser() so the session JWT is verified with Supabase Auth
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isClientRoute = CLIENT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isDeveloperRoute = DEVELOPER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isSharedProtected = SHARED_PROTECTED.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if ((isClientRoute || isDeveloperRoute || isSharedProtected) && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/';
    redirectUrl.searchParams.set('auth', 'login');
    redirectUrl.searchParams.set('auth_error', 'Please sign in to access your workspace.');
    return NextResponse.redirect(redirectUrl);
  }

  // Enforce strict backend role isolation (never trust client storage or URL params).
  // Performance optimization: when the JWT already carries a locked server-only
  // `app_metadata.role` (and `role_pending` is not true), avoid an extra PostgREST
  // query on every single Link navigation and prefetch request.
  if (user && (isClientRoute || isDeveloperRoute || isSharedProtected)) {
    const appMeta = (user.app_metadata ?? null) as Record<string, unknown> | null;
    const hasLockedJwtRole =
      appMeta?.role_pending !== true &&
      (appMeta?.role === 'client' || appMeta?.role === 'developer');

    let profileRole: unknown = null;
    let profileRowFound = false;

    if (!hasLockedJwtRole) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      // If profile lookup failed transiently (network/RLS hiccup), let the server layout
      // handle verification rather than bouncing a signed-in user to /auth/select-role.
      if (profileError) {
        return supabaseResponse;
      }

      profileRole = profile?.role;
      profileRowFound = Boolean(profile);
    }

    const { role } = resolveAuthoritativeRole({
      profileRole,
      appMetadata: appMeta,
      userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
      profileRowFound,
    });

    if (!role) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/auth/select-role';
      redirectUrl.search = '';
      return NextResponse.redirect(redirectUrl);
    }

    if (isSharedProtected) {
      const target = request.nextUrl.clone();
      target.pathname = getRoleHomePath(role);
      return NextResponse.redirect(target);
    }

    if (isClientRoute && role !== 'client') {
      const target = request.nextUrl.clone();
      target.pathname = '/developer/dashboard';
      return NextResponse.redirect(target);
    }

    if (isDeveloperRoute && role !== 'developer') {
      const target = request.nextUrl.clone();
      target.pathname = '/client/dashboard';
      return NextResponse.redirect(target);
    }
  }

  return supabaseResponse;
}
