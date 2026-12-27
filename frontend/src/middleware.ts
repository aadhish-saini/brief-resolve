import type { NextRequest } from 'next/server';
import type { NextFetchEvent } from 'next/server';
import { clerkMiddleware } from '@clerk/nextjs/server';
import { usesClerk } from '@/lib/auth/provider';
import { updateSession } from '@/lib/supabase/middleware';

const clerk = clerkMiddleware();

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  return usesClerk() ? clerk(request, event) : updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
