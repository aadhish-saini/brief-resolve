import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { readWorkspaceIdentity } from '@/lib/auth/identity';
import { isClerkConfigured } from '@/lib/auth/provider';
import { isSupabaseConfigured } from './env';
import { createSupabaseServerClient } from './server';
import {
  getRoleHomePath,
  resolveAuthoritativeRole,
  type UserRole,
} from './roles';

export interface VerifiedSessionUser {
  userId: string;
  email: string | null;
  role: UserRole;
  roleSource: 'profile' | 'app_metadata' | 'user_metadata';
}

/**
 * Server Component guard used by `/client/layout.tsx` and `/developer/layout.tsx`.
 * Authenticates strictly via Clerk and authorizes against `public.profiles.role`.
 */
export async function requireRole(
  expectedRole: UserRole
): Promise<VerifiedSessionUser | null> {
  if (!isClerkConfigured()) {
    redirect(
      '/?auth=login&auth_error=Clerk+authentication+is+not+configured+yet.+Add+Clerk+keys+to+continue.'
    );
  }

  const session = await auth();
  if (!session.userId) {
    redirect('/?auth=login&auth_error=Please+sign+in+to+access+your+workspace.');
  }

  if (!isSupabaseConfigured()) {
    redirect('/auth/select-role');
  }

  const supabase = await createSupabaseServerClient();
  const { user } = await readWorkspaceIdentity(supabase);

  if (!user) {
    redirect('/auth/select-role');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  const resolved = resolveAuthoritativeRole({
    profileRole: profile?.role,
    appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
    userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
    profileRowFound: Boolean(profile) && !profileError,
  });

  if (!resolved.role || resolved.source === 'unset') {
    redirect('/auth/select-role');
  }

  if (resolved.role !== expectedRole) {
    redirect(getRoleHomePath(resolved.role));
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    role: resolved.role,
    roleSource: resolved.source,
  };
}
