import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
import { isClerkConfigured, type AuthProviderKind } from './provider';

export type WorkspaceUser = Pick<User, 'id' | 'email' | 'user_metadata' | 'app_metadata'>;

/**
 * Returns the active authentication provider for the current server request.
 * Checks Clerk first (if configured); otherwise falls back to Supabase Auth cookies.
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
 * Creates a Supabase client scoped to an active Clerk session token when Clerk is signed in.
 */
export async function createClerkScopedSupabaseClient(): Promise<SupabaseClient | null> {
  if (!isClerkConfigured()) return null;
  const config = getSupabasePublicConfig();
  if (!config) return null;
  const session = await auth();
  if (!session.userId) return null;
  return createClient(config.url, config.publishableKey, {
    accessToken: () => session.getToken(),
  });
}

/**
 * Resolves the canonical BriefResolve profile identity for the current server request.
 * Supports Clerk (Google OAuth) and Supabase Auth (GitHub OAuth & email/password)
 * simultaneously without disabling either provider.
 */
export async function readWorkspaceIdentity(supabase: SupabaseClient): Promise<{
  user: WorkspaceUser | null;
  provider: AuthProviderKind | null;
  signedIn: boolean;
  unavailable: boolean;
  setupIssue?: 'migration_required' | 'connection';
}> {
  // 1. Check for an active Clerk session (Google OAuth)
  const clerkUserId = await getActiveClerkUserId();
  if (clerkUserId) {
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

  // 2. Otherwise check the active Supabase Auth session (GitHub OAuth & email/password)
  const { data, error } = await supabase.auth.getUser();
  const user = error ? null : data.user;
  return {
    user,
    provider: user ? 'supabase' : null,
    signedIn: Boolean(user),
    unavailable: Boolean(error?.status && error.status >= 500),
  };
}
