import { NextResponse, type NextRequest } from 'next/server';
import { assignClerkRole } from '@/lib/auth/clerk-onboarding';
import { getActiveClerkUserId } from '@/lib/auth/identity';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { persistInitialRoleForUser } from '@/lib/supabase/server-auth';
import { getRoleHomePath, isValidRole } from '@/lib/supabase/roles';

/**
 * Assigns an initial role (`client` | `developer`) for an authenticated user
 * whose account genuinely has NO role assigned yet.
 *
 * SECURITY:
 * - Authenticates the caller via `supabase.auth.getUser()`.
 * - Refuses to overwrite any account that already has a locked role (returns 409).
 */
export async function POST(request: NextRequest) {
  if (request.headers.get('sec-fetch-site') === 'cross-site' ||
      (request.headers.has('origin') && request.headers.get('origin') !== request.nextUrl.origin)) {
    return NextResponse.json({ ok: false, error: 'Open BriefResolve directly to set up your account.' }, { status: 403 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Authentication is not configured on the server.' },
      { status: 503 }
    );
  }

  let body: { role?: unknown } = {};
  try {
    body = (await request.json()) as { role?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  if (!isValidRole(body.role)) {
    return NextResponse.json(
      { ok: false, error: 'Please select either Client or Developer.' },
      { status: 400 }
    );
  }

  try {
    // Dispatch strictly by the caller's ACTIVE session provider (not a global flag)
    const clerkUserId = await getActiveClerkUserId();
    if (clerkUserId) return await assignClerkRole(body.role);

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'You must be signed in to complete account setup.' },
        { status: 401 }
      );
    }

    const result = await persistInitialRoleForUser(supabase, user, body.role);

    if (result.alreadyAssigned) {
      return NextResponse.json(
        {
          ok: true,
          role: result.role,
          redirectPath: getRoleHomePath(result.role),
          alreadyAssigned: true,
        },
        { status: 200 }
      );
    }

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || 'Could not save your selected role.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        role: result.role,
        redirectPath: getRoleHomePath(result.role),
        persistedTo: result.persistedTo,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'Unable to save your role right now. Please try again.',
      },
      { status: 500 }
    );
  }
}
