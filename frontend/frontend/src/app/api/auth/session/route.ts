import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getRoleHomePath, resolveAuthoritativeRole } from '@/lib/supabase/roles';

/**
 * Server-side session inspection endpoint.
 * Validates the user JWT against Supabase Auth via `getUser()` and resolves
 * the authoritative role from `public.profiles` -> `app_metadata` -> signup fallback.
 * Never exposes secret keys.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        authenticated: false,
        user: null,
        role: null,
        roleSource: 'unset',
        redirectPath: null,
      },
      { status: 200 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        {
          configured: true,
          authenticated: false,
          user: null,
          role: null,
          roleSource: 'unset',
          redirectPath: null,
        },
        { status: 200 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, full_name, avatar_url')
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
        user: {
          id: user.id,
          email: user.email,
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
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        authenticated: false,
        error: err instanceof Error ? err.message : 'Unable to validate session.',
      },
      { status: 500 }
    );
  }
}
