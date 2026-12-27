import { NextResponse } from 'next/server';
import { getActiveClerkUserId, readWorkspaceIdentity } from '@/lib/auth/identity';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

/**
 * Server-side provider-aware session inspection endpoint.
 * Supports both Clerk (Google OAuth) and Supabase Auth (GitHub OAuth / email/password).
 * Never exposes secret keys.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    const clerkUserId = await getActiveClerkUserId();
    const signedIn = Boolean(clerkUserId);
    return NextResponse.json(
      {
        configured: false,
        authenticated: signedIn,
        provider: signedIn ? 'clerk' : null,
        user: null,
        role: null,
        roleSource: 'unset',
        redirectPath: signedIn ? '/auth/select-role' : null,
      },
      { status: 200 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { user, provider, signedIn, unavailable } = await readWorkspaceIdentity(supabase);
    if (unavailable) {
      return NextResponse.json(
        {
          configured: true,
          authenticated: signedIn,
          provider,
          error: 'Workspace identity is temporarily unavailable.',
        },
        { status: 503 }
      );
    }
    if (!user) {
      return NextResponse.json(
        {
          configured: true,
          authenticated: signedIn,
          provider,
          user: null,
          role: null,
          roleSource: 'unset',
          redirectPath: signedIn ? '/auth/select-role' : null,
        },
        { status: 200 }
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

    return NextResponse.json(
      {
        configured: true,
        authenticated: true,
        provider,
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
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        configured: true,
        authenticated: false,
        error: 'Unable to validate session.',
      },
      { status: 500 }
    );
  }
}
