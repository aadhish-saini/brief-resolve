import { createBrowserClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getBrowserClerk } from '@/lib/auth/browser';
import { isClerkConfigured, type AuthProviderKind } from '@/lib/auth/provider';
import type { WorkspaceUser } from '@/lib/auth/identity';
import { getSupabasePublicConfig, isSupabaseConfigured } from './env';

export { isSupabaseConfigured };

let supabaseCookieClient: SupabaseClient | null = null;
let clerkTokenClient: SupabaseClient | null = null;

function getWindowClerkSessionActive(): boolean {
  if (typeof window === 'undefined' || !isClerkConfigured()) return false;
  const browser = window as Window & {
    Clerk?: { loaded?: boolean; session?: unknown };
  };
  return Boolean(browser.Clerk?.loaded && browser.Clerk?.session);
}

/**
 * Always returns the cookie-backed Supabase Auth browser client.
 * Used explicitly by GitHub OAuth, email/password sign-in, and password reset.
 */
export function createSupabaseAuthBrowserClient(): SupabaseClient {
  if (supabaseCookieClient) return supabaseCookieClient;
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }
  supabaseCookieClient = createBrowserClient(config.url, config.publishableKey);
  return supabaseCookieClient;
}

function createClerkTokenBrowserClient(): SupabaseClient {
  if (clerkTokenClient) return clerkTokenClient;
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
    );
  }
  clerkTokenClient = createClient(config.url, config.publishableKey, {
    accessToken: async () => (await getBrowserClerk())?.session?.getToken() ?? null,
  });
  return clerkTokenClient;
}

/**
 * Provider-aware Supabase browser client for workspace queries and Realtime.
 * - Uses the Clerk-token client when a Clerk session (Google OAuth) is active.
 * - Uses the Supabase cookie client for GitHub OAuth / email/password sessions.
 */
export function createSupabaseBrowserClient(): SupabaseClient {
  if (getWindowClerkSessionActive()) {
    return createClerkTokenBrowserClient();
  }
  return createSupabaseAuthBrowserClient();
}

/**
 * Determines which authentication provider currently holds an active browser session.
 */
export async function getBrowserAuthProvider(): Promise<AuthProviderKind | null> {
  if (typeof window === 'undefined') return null;

  if (isClerkConfigured()) {
    const clerk = await getBrowserClerk();
    if (clerk?.session && clerk.user) return 'clerk';
  }

  if (isSupabaseConfigured()) {
    const cookieClient = createSupabaseAuthBrowserClient();
    const { data } = await cookieClient.auth.getSession();
    if (data.session?.user) return 'supabase';
  }

  return null;
}

/**
 * Resolves the canonical BriefResolve profile user in the browser for either provider.
 */
export async function getBrowserWorkspaceUser(
  supabase: SupabaseClient
): Promise<{ data: { user: WorkspaceUser | null }; error: unknown }> {
  if (isClerkConfigured()) {
    const clerk = await getBrowserClerk();
    if (clerk?.session && clerk.user) {
      const tokenClient = createClerkTokenBrowserClient();
      const { data: profileId, error } = await tokenClient.rpc('briefresolve_actor_id');
      if (typeof profileId !== 'string') return { data: { user: null }, error };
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
  }

  // GitHub OAuth & email/password sessions live on the Supabase cookie client
  const cookieClient = createSupabaseAuthBrowserClient();
  const target = supabase === clerkTokenClient ? cookieClient : supabase;
  return target.auth.getUser();
}
