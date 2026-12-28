import { NextResponse } from 'next/server';
import { getActiveClerkUserId, readWorkspaceIdentity } from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

function sessionResponse(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

/**
 * Server-side Clerk session inspection endpoint.
 * Never exposes secret keys.
 */
export async function GET() {
  if (!isClerkConfigured() || !isSupabaseConfigured()) {
    const clerkUserId = await getActiveClerkUserId();
    const signedIn = Boolean(clerkUserId);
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
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { user, provider, signedIn, unavailable } = await readWorkspaceIdentity(supabase);
    if (unavailable) {
      return sessionResponse(
        {
          configured: true,
          authenticated: signedIn,
          provider,
          error: 'Workspace identity is temporarily unavailable.',
        },
        503
      );
    }
    if (!user) {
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
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, email, full_name, avatar_url')
      .eq('user_id', user.id)
      .maybeSingle();

    const resolved = resolveAuthoritativeRole({
      profileRole: profile?.role,
      appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
      userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
      profileRowFound: Boolean(profile) && !profileError,
    });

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
    return sessionResponse(
      {
        configured: true,
        authenticated: false,
        error: 'Unable to validate session.',
      },
      500
    );
  }
}
