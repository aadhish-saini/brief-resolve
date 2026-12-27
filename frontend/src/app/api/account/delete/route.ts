import { auth, clerkClient } from '@clerk/nextjs/server';
import { NextResponse, type NextRequest } from 'next/server';
import { usesClerk } from '@/lib/auth/provider';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
<<<<<<< HEAD
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
=======
import { usesClerk } from '@/lib/auth/provider';
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836

/**
 * Permanently deletes the currently authenticated user's account.
 *
 * Supports BOTH authentication modes:
 * - Supabase Auth: verifies via `supabase.auth.getUser()`, deletes `auth.users` row (cascades).
 * - Clerk Auth: verifies active Clerk session, looks up the linked Supabase profile &
 *   optional legacy `supabase_user_id`, deletes the Clerk user (idempotent on 404), and
 *   deletes the Supabase profile / legacy auth user so no orphaned PII remains.
 *
 * SECURITY:
 * - Never accepts a user_id from the client request body.
 * - Requires exact `{ confirmation: "DELETE" }`.
 * - Enforces same-origin CSRF check and strict auth rate limiting.
 */
export async function DELETE(request: NextRequest) {
<<<<<<< HEAD
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    (request.headers.has('origin') && request.headers.get('origin') !== request.nextUrl.origin)
  ) {
    return NextResponse.json(
      { ok: false, error: 'Open BriefResolve directly to delete your account.' },
      { status: 403 }
    );
  }

=======
  if (usesClerk()) {
    return NextResponse.json({ ok: false, error: 'Manage your Clerk sign-in from Account Settings.' }, { status: 400 });
  }
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Authentication is not configured on the server.' },
      { status: 503 }
    );
  }

  let body: { confirmation?: unknown } = {};
  try {
    body = (await request.json()) as { confirmation?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid request body.' },
      { status: 400 }
    );
  }

  if (body.confirmation !== 'DELETE') {
    return NextResponse.json(
      { ok: false, error: 'Please type DELETE to confirm permanent account deletion.' },
      { status: 400 }
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Account deletion requires a valid server-side SUPABASE_SECRET_KEY in frontend/.env.local. No data was deleted.',
      },
      { status: 503 }
    );
  }

  if (usesClerk()) {
    const session = await auth();
    const issuer = session.sessionClaims?.iss;
    if (!session.userId || typeof issuer !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'You must be signed in to delete your account.' },
        { status: 401 }
      );
    }

    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth, session.userId);
    if (limited) return limited;

    try {
      const admin = createSupabaseAdminClient();
      const { data: link } = await admin
        .rpc('briefresolve_get_clerk_link', {
          p_issuer: issuer,
          p_subject: session.userId,
        })
        .maybeSingle<{ profile_id: string; supabase_user_id: string | null }>();

      // Delete Supabase profile / linked auth user first so retries stay idempotent
      // while the Clerk session still exists if the DB step fails transiently.
      if (link?.profile_id) {
        if (link.supabase_user_id) {
          const { error: authDelError } = await admin.auth.admin.deleteUser(link.supabase_user_id);
          if (authDelError && authDelError.status !== 404) {
            return NextResponse.json(
              { ok: false, error: 'Could not remove linked authentication record. No Clerk account was deleted.' },
              { status: 500 }
            );
          }
        }
        const { error: profileDelError } = await admin
          .from('profiles')
          .delete()
          .eq('user_id', link.profile_id);
        if (profileDelError) {
          return NextResponse.json(
            { ok: false, error: 'Could not delete workspace profile data. No Clerk account was deleted.' },
            { status: 500 }
          );
        }
      }

      // Delete the Clerk account (idempotent if already removed)
      const client = await clerkClient();
      try {
        await client.users.deleteUser(session.userId);
      } catch (err: unknown) {
        const status = (err as { status?: number })?.status;
        if (status !== 404) {
          return NextResponse.json(
            { ok: false, error: 'Workspace data was deleted, but Clerk sign-in deletion failed. Delete your sign-in from Account Settings or retry.' },
            { status: 502 }
          );
        }
      }

      return NextResponse.json({ ok: true }, { status: 200 });
    } catch {
      return NextResponse.json(
        { ok: false, error: 'Unexpected error deleting account.' },
        { status: 500 }
      );
    }
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { ok: false, error: 'You must be signed in to delete your account.' },
      { status: 401 }
    );
  }

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth, user.id);
  if (limited) return limited;

  try {
    const admin = createSupabaseAdminClient();

    // Delete the auth user; foreign keys in public.* cascade associated profile/project data
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      return NextResponse.json(
        { ok: false, error: deleteError.message || 'Unable to delete account.' },
        { status: 500 }
      );
    }

    // Clear the caller's session cookies cleanly
    await supabase.auth.signOut();

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected error deleting account.',
      },
      { status: 500 }
    );
  }
}
