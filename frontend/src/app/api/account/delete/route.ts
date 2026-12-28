import { auth, clerkClient } from '@clerk/nextjs/server';
import { NextResponse, type NextRequest } from 'next/server';
import { normalizeClerkIssuer } from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const runtime = 'nodejs';

/**
 * Permanently deletes the currently authenticated Clerk user's account and
 * associated Supabase workspace data.
 *
 * SECURITY:
 * - Authenticates strictly via Clerk (`auth()`).
 * - Never accepts a user_id from the client request body.
 * - Requires exact `{ confirmation: "DELETE" }`.
 * - Enforces same-origin CSRF check and strict auth rate limiting.
 * - Removes linked legacy `auth.users` row if one still exists from pre-Clerk migration.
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

  if (!isClerkConfigured() || !isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Authentication or database is not configured on the server.' },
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
          'Account deletion is unavailable until the workspace administrator configures database access.',
      },
      { status: 503 }
    );
  }

  const session = await auth();
  const rawIssuer = session.sessionClaims?.iss;
  if (!session.userId || typeof rawIssuer !== 'string' || !rawIssuer.trim()) {
    return NextResponse.json(
      { ok: false, error: 'You must be signed in to delete your account.' },
      { status: 401 }
    );
  }
  const issuer = normalizeClerkIssuer(rawIssuer);

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth, session.userId);
  if (limited) return limited;

  try {
    const admin = createSupabaseAdminClient();
    const { data: link, error: linkError } = await admin
      .rpc('briefresolve_get_clerk_link', {
        p_issuer: issuer,
        p_subject: session.userId,
      })
      .maybeSingle<{ profile_id: string; supabase_user_id: string | null }>();
    if (linkError) {
      return NextResponse.json(
        { ok: false, error: 'Workspace account details could not be verified. Try again later.' },
        { status: 503 }
      );
    }

    // Delete Supabase workspace profile first (cascades dependent rows) so transient
    // DB failures stay idempotent while the Clerk session still exists.
    if (link?.profile_id) {
      if (link.supabase_user_id) {
        const { error: authDelError } = await admin.auth.admin.deleteUser(link.supabase_user_id);
        if (authDelError && authDelError.status !== 404) {
          return NextResponse.json(
            {
              ok: false,
              error: 'Could not remove legacy database auth record. No Clerk account was deleted.',
            },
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
          {
            ok: false,
            error: 'Could not delete workspace profile data. No Clerk account was deleted.',
          },
          { status: 500 }
        );
      }
    }

    // Delete the Clerk account (idempotent on 404)
    const client = await clerkClient();
    try {
      await client.users.deleteUser(session.userId);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status !== 404) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Workspace data was deleted, but Clerk sign-in deletion failed. Delete your sign-in from Account Settings or retry.',
          },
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
