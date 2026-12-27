import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { linkClerkToExistingSupabaseAccount } from '@/lib/auth/clerk-onboarding';
import { usesClerk } from '@/lib/auth/provider';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';

const linkSchema = z.object({
  password: z.string().min(1, 'Enter your existing BriefResolve password.').max(200),
}).strict();

/**
 * POST /api/auth/link-existing-account
 * Verifies ownership of an existing Supabase Auth account (via password proof)
 * and binds the active verified Clerk identity to the existing profile UUID.
 */
export async function POST(request: NextRequest) {
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    (request.headers.has('origin') && request.headers.get('origin') !== request.nextUrl.origin)
  ) {
    return NextResponse.json({ ok: false, error: 'Open BriefResolve directly to link your account.' }, { status: 403 });
  }

  if (!usesClerk()) {
    return NextResponse.json({ ok: false, error: 'Clerk authentication is not enabled.' }, { status: 400 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = linkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Enter your existing password.' }, { status: 422 });
  }

  try {
    return await linkClerkToExistingSupabaseAccount(parsed.data.password);
  } catch {
    return NextResponse.json({ ok: false, error: 'Unable to link your existing account right now.' }, { status: 500 });
  }
}
