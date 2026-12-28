import { NextResponse, type NextRequest } from 'next/server';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * Permanently deletes the currently authenticated Supabase Auth user's account.
 *
 * SECURITY:
 * - Authenticates strictly via `supabase.auth.getUser()`.
 * - Never accepts a user_id from the client request body.
 * - Requires exact `{ confirmation: "DELETE" }`.
 * - Enforces same-origin CSRF check and strict auth rate limiting.
 */
export async function DELETE(request: NextRequest) {
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    (request.headers.has('origin') && request.headers.get('origin') !== request.nextUrl.origin)
  ) {
    return NextResponse.json(
      { ok: false, error: 'Open BriefResolve directly to delete your account.' },
      { status: 403 }
    );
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

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth, user.id);
  if (limited) return limited;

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
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      return NextResponse.json(
        { ok: false, error: deleteError.message || 'Unable to delete account.' },
        { status: 500 }
      );
    }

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
