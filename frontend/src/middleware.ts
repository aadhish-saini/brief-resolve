import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

export async function middleware(request: NextRequest) {
  const config = getSupabasePublicConfig();
  let response = NextResponse.next({ request });
  const supabase = config && createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (records) => {
        for (const { name, value } of records) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of records) response.cookies.set(name, value, options);
      },
    },
  });

  const claims = supabase ? (await supabase.auth.getClaims()).data?.claims : null;
  const protectedPage = /^\/(client|developer|dashboard|projects|account)(?:\/|$)/.test(request.nextUrl.pathname);
  if (!claims?.sub && protectedPage) {
    const login = new URL('/login', request.url);
    const redirect = NextResponse.redirect(login);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = { matcher: ['/((?!api|_next/|favicon.ico|.*\\.[^/]+$).*)'] };
