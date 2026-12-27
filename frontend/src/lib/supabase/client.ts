import { createBrowserClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getBrowserClerk } from '@/lib/auth/browser';
import { usesClerk } from '@/lib/auth/provider';
import type { WorkspaceUser } from '@/lib/auth/identity';
import { getSupabasePublicConfig, isSupabaseConfigured } from './env';

export { isSupabaseConfigured };

let browserClient: SupabaseClient | null = null;

/**
 * Singleton Supabase browser client for Client Components.
 * Uses only NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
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

  browserClient = usesClerk() ? createClient(config.url, config.publishableKey, {
    accessToken: async () => (await getBrowserClerk())?.session?.getToken() ?? null,
  }) : createBrowserClient(config.url, config.publishableKey);
  return browserClient;
}

export async function getBrowserWorkspaceUser(supabase: SupabaseClient): Promise<{ data: { user: WorkspaceUser | null }; error: unknown }> {
  if (!usesClerk()) return supabase.auth.getUser();
  const clerk = await getBrowserClerk();
  if (!clerk?.user) return { data: { user: null }, error: null };
  const { data: profileId, error } = await supabase.rpc('briefresolve_actor_id');
  if (typeof profileId !== 'string') return { data: { user: null }, error };
  const user = clerk.user;
  return {
    data: { user: {
      id: profileId,
      email: user.primaryEmailAddress?.emailAddress,
      app_metadata: {},
      user_metadata: { full_name: user.fullName, name: user.fullName, avatar_url: user.imageUrl, picture: user.imageUrl },
    } },
    error: null,
  };
}
