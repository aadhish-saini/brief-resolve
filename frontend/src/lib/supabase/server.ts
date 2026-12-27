import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { isClerkConfigured } from '@/lib/auth/provider';
import { getSupabasePublicConfig } from './env';

/**
 * Provider-aware Supabase server client for Server Components, Server Actions, and Route Handlers.
 *
 * - Active Clerk session (Google OAuth): injects the Clerk JWT via `accessToken` so
 *   PostgreSQL RLS resolves `public.briefresolve_actor_id()` from `clerk_identities`.
 * - Active Supabase session (GitHub OAuth / email/password): uses `@supabase/ssr` cookies
 *   so PostgreSQL RLS resolves `auth.uid()` directly.
 */
export async function createSupabaseServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }

  if (isClerkConfigured()) {
    try {
      const session = await auth();
      if (session.userId) {
        return createClient(config.url, config.publishableKey, {
          accessToken: () => session.getToken(),
        });
      }
    } catch {
      // No Clerk request context or Clerk unavailable — fall through to Supabase cookie client
    }
  }

  const cookieStore = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Ignored when invoked from a read-only Server Component.
          // Middleware handles session cookie refresh automatically.
        }
      },
    },
  });
}
