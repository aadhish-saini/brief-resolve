import { NextResponse, type NextRequest } from 'next/server';
import { isValidRole } from '@/lib/supabase/roles';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';

const OAUTH_ROLE_COOKIE = 'br_oauth_role';
const OAUTH_INTENT_COOKIE = 'br_oauth_intent';
const MAX_AGE_SECONDS = 600; // 10 minutes — enough to complete Google OAuth round-trip

/**
 * Stores the user's selected role (`client` | `developer`) and intent (`login` | `signup`)
 * in short-lived HttpOnly cookies right before redirecting to Google/GitHub OAuth.
 *
 * The role survives the Supabase OAuth redirect without placing account choices in provider URLs.
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== request.nextUrl.origin)) {
    return NextResponse.json({ ok: false, error: 'Start sign-in from BriefResolve.' }, { status: 403 });
  }
  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth);
  if (limited) return limited;

  let body: { role?: unknown; intent?: unknown } = {};
  try {
    body = (await request.json()) as { role?: unknown; intent?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  if (!isValidRole(body.role)) {
    return NextResponse.json(
      { ok: false, error: 'Role must be either "client" or "developer".' },
      { status: 400 }
    );
  }

  const intent = body.intent === 'signup' ? 'signup' : 'login';
  const isProd = process.env.NODE_ENV === 'production';

  const response = NextResponse.json({ ok: true });
  response.cookies.set(OAUTH_ROLE_COOKIE, body.role, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
  response.cookies.set(OAUTH_INTENT_COOKIE, intent, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });

  return response;
}
