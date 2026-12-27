import 'server-only';
import { auth } from '@clerk/nextjs/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { usesClerk } from './provider';

export type WorkspaceUser = Pick<User, 'id' | 'email' | 'user_metadata' | 'app_metadata'>;

export async function readWorkspaceIdentity(supabase: SupabaseClient): Promise<{
  user: WorkspaceUser | null;
  signedIn: boolean;
  unavailable: boolean;
  setupIssue?: 'migration_required' | 'connection';
}> {
  if (!usesClerk()) {
    const { data, error } = await supabase.auth.getUser();
    const user = error ? null : data.user;
    return { user, signedIn: Boolean(user), unavailable: Boolean(error?.status && error.status >= 500) };
  }

  const { userId } = await auth();
  if (!userId) return { user: null, signedIn: false, unavailable: false };

  const { data: profileId, error } = await supabase.rpc('briefresolve_actor_id');
  const user = typeof profileId === 'string' ? { id: profileId, app_metadata: {}, user_metadata: {} } : null;
  return {
    user,
    signedIn: true,
    unavailable: Boolean(error),
    setupIssue: error?.code === 'PGRST202' ? 'migration_required' : error ? 'connection' : undefined,
  };
}
