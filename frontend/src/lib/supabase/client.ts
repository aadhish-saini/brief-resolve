import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { WorkspaceUser } from '@/lib/auth/identity';
import { getSupabasePublicConfig, isSupabaseConfigured } from './env';

export { isSupabaseConfigured };

export function createSupabaseBrowserClient(): SupabaseClient {
  const config = getSupabasePublicConfig();
  if (!config) throw new Error('Supabase is not configured.');
  return createBrowserClient(config.url, config.publishableKey);
}

export async function getBrowserWorkspaceUser(
  supabase = createSupabaseBrowserClient()
): Promise<{ data: { user: WorkspaceUser | null }; error: unknown }> {
  const { data: profileId, error } = await supabase.rpc('briefresolve_actor_id');
  if (typeof profileId !== 'string') return { data: { user: null }, error };
  const { data: profile, error: profileError } = await supabase.from('profiles')
    .select('email, full_name, avatar_url').eq('user_id', profileId).maybeSingle();
  return {
    data: {
      user: profile ? {
        id: profileId, email: profile.email, app_metadata: {},
        user_metadata: { name: profile.full_name, full_name: profile.full_name, avatar_url: profile.avatar_url },
      } : null,
    },
    error: profileError,
  };
}
