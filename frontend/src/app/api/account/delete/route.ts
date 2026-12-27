import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { usesClerk } from '@/lib/auth/provider';

/**
 * Permanently deletes the currently authenticated user's account.
 *
 * SECURITY:
 * - Always authenticates the caller via `supabase.auth.getUser()`.
 * - Never accepts a user_id from the client request body.
 * - Requires exact `{ confirmation: "DELETE" }`.
 * - Uses the server-only admin client (`SUPABASE_SECRET_KEY`) so `auth.users`
 *   deletion succeeds and PostgreSQL `ON DELETE CASCADE` removes associated records.
 */
export async function DELETE(request: NextRequest) {
  if (usesClerk()) {
    return NextResponse.json({ ok: false, error: 'Manage your Clerk sign-in from Account Settings.' }, { status: 400 });
  }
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
