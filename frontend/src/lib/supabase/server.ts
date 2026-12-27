import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { isClerkConfigured } from '@/lib/auth/provider';
import { getSupabasePublicConfig } from './env';

/**
 * Supabase server client for Server Components, Server Actions, and Route Handlers.
 *
 * Authentication is handled strictly by Clerk:
 * - Injects the active Clerk session JWT via `accessToken` so PostgreSQL RLS
 *   resolves `public.briefresolve_actor_id()` from `briefresolve_auth.clerk_identities`.
 * - Supabase is used strictly as the database, Storage, and Realtime backend.
 */
export async function createSupabaseServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }

  return createClient(config.url, config.publishableKey, {
    accessToken: async () => {
      if (!isClerkConfigured()) return null;
      try {
        const session = await auth();
        return session.userId ? await session.getToken() : null;
      } catch {
        return null;
      }
    },
  });
}
