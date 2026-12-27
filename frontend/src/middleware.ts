import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { isClerkConfigured } from '@/lib/auth/provider';
import { updateSession } from '@/lib/supabase/middleware';

/**
 * Hybrid Provider-Aware Middleware:
 * - Google OAuth sessions live in Clerk.
 * - GitHub OAuth & email/password sessions live in Supabase Auth cookies.
 *
 * When Clerk is configured:
 *   1. `clerkMiddleware` runs so `auth()` works cleanly in Route Handlers & Server Components.
 *   2. If the caller has an active Clerk session (`session.userId`), allow through
 *      (server layouts & API routes verify linked profile + role server-side).
 *   3. Otherwise, delegate directly to Supabase `updateSession(request)` so GitHub
 *      and email/password users remain authenticated and role-isolated.
 */
const hybridMiddleware = clerkMiddleware(async (auth, request) => {
  const session = await auth();
  if (session.userId) {
    return NextResponse.next();
  }
  return updateSession(request);
});

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  return isClerkConfigured() ? hybridMiddleware(request, event) : updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
