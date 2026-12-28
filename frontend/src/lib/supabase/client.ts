import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getSupabasePublicConfig, isSupabaseConfigured } from './env';

export { isSupabaseConfigured };

let browserClient: SupabaseClient | null = null;

/**
 * Singleton Supabase browser client for Client Components.
 * Uses only NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 * (or NEXT_PUBLIC_SUPABASE_ANON_KEY).
 */
export function createSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) {
    return browserClient;
  }

  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }

  browserClient = createBrowserClient(config.url, config.publishableKey);
  return browserClient;
}

/**
 * Resolves the authenticated Supabase Auth user for browser workspace hooks.
 */
export async function getBrowserWorkspaceUser(
  supabase?: SupabaseClient
): Promise<{ data: { user: User | null }; error: unknown }> {
  if (!isSupabaseConfigured()) {
    return { data: { user: null }, error: null };
  }
  const client = supabase ?? createSupabaseBrowserClient();
  return client.auth.getUser();
}
