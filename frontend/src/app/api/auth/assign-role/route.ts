import { NextResponse, type NextRequest } from 'next/server';
import { assignClerkRole } from '@/lib/auth/clerk-onboarding';
import { getActiveClerkUserId } from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { logServerEvent } from '@/lib/security/errors';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { isValidRole } from '@/lib/supabase/roles';

/**
 * Assigns an initial role (`client` | `developer`) for an authenticated Clerk user
 * whose account genuinely has NO role assigned yet in `public.profiles`.
 *
 * SECURITY:
 * - Authenticates strictly via Clerk (`auth()`).
 * - Refuses to overwrite any account that already has a locked role.
 */
export async function POST(request: NextRequest) {
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    (request.headers.has('origin') && request.headers.get('origin') !== request.nextUrl.origin)
  ) {
    return NextResponse.json(
      { ok: false, error: 'Open BriefResolve directly to set up your account.' },
      { status: 403 }
    );
  }

  if (!isClerkConfigured() || !isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Authentication or database is not configured on the server.' },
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
    const clerkUserId = await getActiveClerkUserId();
    if (!clerkUserId) {
      return NextResponse.json(
        { ok: false, error: 'You must be signed in to complete account setup.' },
        { status: 401 }
      );
    }

    return await assignClerkRole(body.role);
  } catch (err) {
    logServerEvent('error', 'ASSIGN_ROLE_ROUTE_EXCEPTION', {
      message: err instanceof Error ? err.message : 'Unable to save role',
    });
    return NextResponse.json(
      { ok: false, error: 'Unable to save your role right now. Please try again.' },
      { status: 500 }
    );
  }
}
