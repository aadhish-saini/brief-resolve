import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
import { isClerkConfigured, type AuthProviderKind } from './provider';

export type WorkspaceUser = Pick<User, 'id' | 'email' | 'user_metadata' | 'app_metadata'>;

/**
 * Returns the active Clerk user ID for the current server request, or null if signed out
 * or if Clerk is not configured in the environment.
 */
export async function getActiveClerkUserId(): Promise<string | null> {
  if (!isClerkConfigured()) return null;
  try {
    const session = await auth();
    return session.userId ?? null;
  } catch {
    return null;
  }
}

/**
 * Creates a Supabase client authenticated with the active Clerk session JWT
 * (used strictly for PostgreSQL RLS, Storage, and Realtime — never Supabase Auth).
 */
export async function createClerkScopedSupabaseClient(): Promise<SupabaseClient | null> {
  if (!isClerkConfigured()) return null;
  const config = getSupabasePublicConfig();
  if (!config) return null;
  try {
    const session = await auth();
    if (!session.userId) return null;
    return createClient(config.url, config.publishableKey, {
      accessToken: () => session.getToken(),
    });
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical BriefResolve `public.profiles.user_id` UUID for the active
 * Clerk-authenticated request via `public.briefresolve_actor_id()`.
 *
 * No Supabase Auth fallback exists — Clerk is the sole identity provider.
 */
export async function readWorkspaceIdentity(supabase: SupabaseClient): Promise<{
  user: WorkspaceUser | null;
  provider: AuthProviderKind | null;
  signedIn: boolean;
  unavailable: boolean;
  setupIssue?: 'migration_required' | 'clerk_unconfigured' | 'connection';
}> {
  if (!isClerkConfigured()) {
    return {
      user: null,
      provider: null,
      signedIn: false,
      unavailable: true,
      setupIssue: 'clerk_unconfigured',
    };
  }

  const clerkUserId = await getActiveClerkUserId();
  if (!clerkUserId) {
    return {
      user: null,
      provider: null,
      signedIn: false,
      unavailable: false,
    };
  }

  const { data: profileId, error } = await supabase.rpc('briefresolve_actor_id');
  const user: WorkspaceUser | null =
    typeof profileId === 'string'
      ? { id: profileId, app_metadata: {}, user_metadata: {} }
      : null;

  return {
    user,
    provider: 'clerk',
    signedIn: true,
    unavailable: Boolean(error),
    setupIssue:
      error?.code === 'PGRST202' ? 'migration_required' : error ? 'connection' : undefined,
  };
}
