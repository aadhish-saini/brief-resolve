import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { usesClerk } from '@/lib/auth/provider';
import { getSupabasePublicConfig } from './env';

/**
 * Supabase server client for Server Components, Server Actions, and Route Handlers.
 * Uses the signed-in identity's token so Supabase row-level security applies.
 */
export async function createSupabaseServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }

  if (usesClerk()) {
    const session = await auth();
    return createClient(config.url, config.publishableKey, { accessToken: () => session.getToken() });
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
