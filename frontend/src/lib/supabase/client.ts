import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getBrowserClerk } from '@/lib/auth/browser';
import { isClerkConfigured, type AuthProviderKind } from '@/lib/auth/provider';
import type { WorkspaceUser } from '@/lib/auth/identity';
import { getSupabasePublicConfig, isSupabaseConfigured } from './env';

export { isSupabaseConfigured };

let clerkTokenClient: SupabaseClient | null = null;

/**
 * Browser Supabase client authenticated strictly via Clerk's session JWT.
 * Used for RLS-scoped PostgreSQL queries, Storage uploads, and Realtime channels.
 * Supabase Auth cookies/sessions are never created or used.
 */
export function createSupabaseBrowserClient(): SupabaseClient {
  if (clerkTokenClient) return clerkTokenClient;
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }
  clerkTokenClient = createClient(config.url, config.publishableKey, {
    accessToken: async () => {
      if (!isClerkConfigured()) return null;
      return (await getBrowserClerk())?.session?.getToken() ?? null;
    },
  });
  return clerkTokenClient;
}

/**
 * Returns `'clerk'` when a Clerk browser session is active, otherwise `null`.
 */
export async function getBrowserAuthProvider(): Promise<AuthProviderKind | null> {
  if (typeof window === 'undefined' || !isClerkConfigured()) return null;
  const clerk = await getBrowserClerk();
  return clerk?.session && clerk.user ? 'clerk' : null;
}

/**
 * Resolves the canonical BriefResolve `public.profiles.user_id` UUID in the browser
 * for the active Clerk user via `public.briefresolve_actor_id()`.
 */
export async function getBrowserWorkspaceUser(
  supabase?: SupabaseClient
): Promise<{ data: { user: WorkspaceUser | null }; error: unknown }> {
  if (!isClerkConfigured()) {
    return { data: { user: null }, error: null };
  }

  const clerk = await getBrowserClerk();
  if (!clerk?.session || !clerk.user) {
    return { data: { user: null }, error: null };
  }

  const target = supabase ?? createSupabaseBrowserClient();
  let { data: profileId, error } = await target.rpc('briefresolve_actor_id');
  if (typeof profileId !== 'string' && error) {
    // One short retry helps smooth out transient token hydration right after OAuth redirect
    await new Promise((resolve) => setTimeout(resolve, 250));
    const retry = await target.rpc('briefresolve_actor_id');
    profileId = retry.data;
    error = retry.error;
  }
  if (typeof profileId !== 'string') {
    return { data: { user: null }, error };
  }

  const user = clerk.user;
  return {
    data: {
      user: {
        id: profileId,
        email: user.primaryEmailAddress?.emailAddress,
        app_metadata: {},
        user_metadata: {
          full_name: user.fullName,
          name: user.fullName,
          avatar_url: user.imageUrl,
          picture: user.imageUrl,
        },
      },
    },
    error: null,
  };
}
