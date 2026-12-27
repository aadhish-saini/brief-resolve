import { NextResponse, type NextRequest } from 'next/server';

/**
 * Legacy Supabase OAuth callback — retired after migration to Clerk-only authentication.
 * All Google and GitHub OAuth sign-ins now complete at `/auth/clerk-callback` and
 * `/auth/clerk-complete`.
 */
export async function GET(request: NextRequest) {
  const { origin } = new URL(request.url);
  const loginUrl = new URL('/', origin);
  loginUrl.searchParams.set('auth', 'login');
  loginUrl.searchParams.set(
    'auth_error',
    'Please sign in again using Clerk (Google, GitHub, or email).'
  );
  return NextResponse.redirect(loginUrl);
}
