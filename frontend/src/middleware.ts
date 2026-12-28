import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { isClerkConfigured } from '@/lib/auth/provider';

const isProtectedPage = createRouteMatcher([
  '/client(.*)',
  '/developer(.*)',
  '/dashboard(.*)',
  '/projects(.*)',
  '/account(.*)',
  '/auth/select-role(.*)',
]);

/**
 * Clerk-ONLY Authentication Middleware.
 *
 * - Runs `clerkMiddleware` on all matched routes so `auth()` works in Server Components
 *   and Route Handlers.
 * - Redirects unauthenticated page requests for protected workspaces to the login modal.
 * - Role isolation (Client vs Developer) and database profile verification are enforced
 *   server-side in `requireRole()` and `requireApiAuth()`.
 * - Public API routes (`/api/health`, `/api/v1/briefs/*` API-key auth, `/api/auth/oauth-intent`)
 *   remain reachable and handle their own authorization.
 */
const clerkOnlyMiddleware = clerkMiddleware(
  async (auth, request) => {
    if (isProtectedPage(request)) {
      const session = await auth();
      if (!session.userId) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = '/';
        loginUrl.searchParams.set('auth', 'login');
        loginUrl.searchParams.set('auth_error', 'Please sign in to access your workspace.');
        return NextResponse.redirect(loginUrl);
      }
    }
    return NextResponse.next();
  },
  {
    frontendApiProxy: { enabled: true },
  }
);

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  if (!isClerkConfigured()) {
    // Fail closed on protected workspace pages if Clerk env vars are missing
    if (isProtectedPage(request)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/';
      loginUrl.searchParams.set('auth', 'login');
      loginUrl.searchParams.set(
        'auth_error',
        'Clerk authentication is not configured yet. Please add Clerk keys.'
      );
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  return clerkOnlyMiddleware(request, event);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    '/__clerk/:path*',
  ],
};
