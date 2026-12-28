import 'server-only';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { isValidRole, type UserRole } from '@/lib/supabase/roles';
import { logServerEvent } from '@/lib/security/errors';

export type WorkspaceUser = Pick<User, 'id' | 'email' | 'user_metadata' | 'app_metadata'>;

export async function readNativeSession(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || typeof claims.session_id !== 'string' || typeof claims.email !== 'string') return null;
  return {
    userId: claims.sub,
    sessionId: claims.session_id,
    email: claims.email,
    metadata: claims.user_metadata ?? {},
    usedPassword: Array.isArray(claims.amr) && claims.amr.some((entry) =>
      typeof entry === 'string' ? entry === 'password' : entry.method === 'password'),
  };
}

interface WorkspaceIdentity {
  signedIn: boolean;
  verified: boolean;
  unavailable: boolean;
  provider: 'supabase' | null;
  user: WorkspaceUser | null;
  role: UserRole | null;
  email?: string;
}

export async function readWorkspaceIdentity(supabase: SupabaseClient): Promise<WorkspaceIdentity> {
  const session = await readNativeSession(supabase);
  const identity: WorkspaceIdentity = {
    signedIn: Boolean(session), verified: false, unavailable: false,
    provider: session ? 'supabase' : null, user: null, role: null, email: session?.email,
  };
  if (!session) return identity;

  const { data: verified, error: verificationError } = await supabase.rpc('briefresolve_current_session_verified');
  if (verificationError) {
    logServerEvent('warn', 'WORKSPACE_EMAIL_VERIFICATION_LOOKUP_FAILED', { code: verificationError.code });
    return { ...identity, unavailable: true };
  }
  if (verified !== true) return identity;
  identity.verified = true;

  const { data: profileId, error: actorError } = await supabase.rpc('briefresolve_actor_id');
  if (actorError) return { ...identity, unavailable: true };
  if (typeof profileId !== 'string') return identity;

  const { data: profile, error: profileError } = await supabase.from('profiles')
    .select('email, full_name, avatar_url, role').eq('user_id', profileId).maybeSingle();
  if (profileError || !profile || !isValidRole(profile.role)) return { ...identity, unavailable: true };
  return {
    ...identity,
    role: profile.role,
    user: {
      id: profileId,
      email: profile.email,
      app_metadata: {},
      user_metadata: { full_name: profile.full_name, name: profile.full_name, avatar_url: profile.avatar_url },
    },
  };
}
