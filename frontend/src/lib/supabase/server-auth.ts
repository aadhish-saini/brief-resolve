import { redirect } from 'next/navigation';
import { readWorkspaceIdentity } from '@/lib/auth/identity';
import { isSupabaseConfigured } from './env';
import { createSupabaseServerClient } from './server';
import { getRoleHomePath, type UserRole } from './roles';

export async function requireRole(expectedRole: UserRole) {
  if (!isSupabaseConfigured()) redirect('/auth/select-role');
  const identity = await readWorkspaceIdentity(await createSupabaseServerClient());
  if (!identity.signedIn) redirect('/login');
  if (identity.unavailable) redirect('/auth/select-role');
  if (!identity.verified) redirect('/auth/verify-email');
  if (!identity.user || !identity.role) redirect('/auth/select-role');
  if (identity.role !== expectedRole) redirect(getRoleHomePath(identity.role));
  return { userId: identity.user.id, email: identity.user.email ?? null, role: identity.role, roleSource: 'profile' };
}
