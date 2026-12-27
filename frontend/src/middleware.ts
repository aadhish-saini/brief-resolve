import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { usesClerk } from '@/lib/auth/provider';
import { updateSession } from '@/lib/supabase/middleware';

const isProtectedPage = createRouteMatcher([
  '/client(.*)',
  '/developer(.*)',
  '/account(.*)',
  '/auth/select-role(.*)',
  '/dashboard(.*)',
  '/projects(.*)',
]);

const clerk = clerkMiddleware(async (auth, request) => {
  if (isProtectedPage(request)) {
    const session = await auth();
    if (!session.userId) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = '';
      return NextResponse.redirect(loginUrl);
    }
  }
});

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  return usesClerk() ? clerk(request, event) : updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
