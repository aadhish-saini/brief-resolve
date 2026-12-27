import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { readWorkspaceIdentity } from '@/lib/auth/identity';
import { usesClerk } from '@/lib/auth/provider';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from './admin';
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
 * Provides defense-in-depth alongside middleware so the wrong role's dashboard HTML
 * is NEVER rendered or flashed, even on direct URL navigation or page refresh.
 */
export async function requireRole(
  expectedRole: UserRole
): Promise<VerifiedSessionUser | null> {
  if (!isSupabaseConfigured()) {
    if (usesClerk()) redirect((await auth()).userId ? '/auth/select-role' : '/login');
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { user, signedIn } = await readWorkspaceIdentity(supabase);

  if (!user) {
    if (usesClerk()) redirect(signedIn ? '/auth/select-role' : '/login');
    redirect('/?auth=login&auth_error=Please+sign+in+to+access+your+workspace.');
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

export interface PersistRoleResult {
  ok: boolean;
  role: UserRole;
  alreadyAssigned: boolean;
  persistedTo?: 'admin' | 'user_metadata';
  error?: string;
}

/**
 * Safely binds an initial role (`client` | `developer`) for an authenticated user
 * whose account genuinely has NO locked role yet.
 *
 * - NEVER overwrites an already assigned role.
 * - Uses the server-only admin client (`app_metadata` + `public.profiles`) when
 *   `SUPABASE_SECRET_KEY` is configured so the role cannot be altered from the browser.
 * - Falls back cleanly to user session metadata when `schema.sql` / secret key setup
 *   has not yet been completed so new Google sign-ups still persist across logins.
 */
export async function persistInitialRoleForUser(
  supabase: SupabaseClient,
  user: User,
  desiredRole: UserRole
): Promise<PersistRoleResult> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  const profileRowFound = Boolean(profile) && !profileError;
  const existing = resolveAuthoritativeRole({
    profileRole: profile?.role,
    appMetadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
    userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
    profileRowFound,
  });

  // Never overwrite an already locked role
  if (existing.role) {
    return {
      ok: true,
      role: existing.role,
      alreadyAssigned: true,
    };
  }

  if (isSupabaseAdminConfigured()) {
    try {
      const admin = createSupabaseAdminClient();
      const nextAppMetadata = {
        ...(user.app_metadata ?? {}),
        role: desiredRole,
        role_pending: false,
      };

      const { error: metaErr } = await admin.auth.admin.updateUserById(user.id, {
        app_metadata: nextAppMetadata,
      });

      if (metaErr) {
        return {
          ok: false,
          role: desiredRole,
          alreadyAssigned: false,
          error: metaErr.message,
        };
      }

      // Create or update profile ONLY when it does not already have a locked role
      if (profileRowFound) {
        await admin
          .from('profiles')
          .update({ role: desiredRole })
          .eq('user_id', user.id);
      } else {
        const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
        const fullName =
          (typeof meta.full_name === 'string' && meta.full_name) ||
          (typeof meta.name === 'string' && meta.name) ||
          '';
        const avatarUrl =
          (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
          (typeof meta.picture === 'string' && meta.picture) ||
          null;

        await admin.from('profiles').upsert(
          {
            user_id: user.id,
            email: user.email ?? '',
            full_name: fullName,
            avatar_url: avatarUrl,
            role: desiredRole,
          },
          { onConflict: 'user_id', ignoreDuplicates: true }
        );
      }

      return {
        ok: true,
        role: desiredRole,
        alreadyAssigned: false,
        persistedTo: 'admin',
      };
    } catch (err) {
      return {
        ok: false,
        role: desiredRole,
        alreadyAssigned: false,
        error: err instanceof Error ? err.message : 'Unable to persist role on server.',
      };
    }
  }

  // Fallback when SUPABASE_SECRET_KEY / schema.sql has not been configured yet:
  // save on the authenticated user's Supabase Auth record so it persists across logins
  // and refreshes rather than failing or redirecting to an error banner.
  const { error: updateErr } = await supabase.auth.updateUser({
    data: {
      ...(user.user_metadata ?? {}),
      intended_role: desiredRole,
    },
  });

  if (updateErr) {
    return {
      ok: false,
      role: desiredRole,
      alreadyAssigned: false,
      error: updateErr.message,
    };
  }

  return {
    ok: true,
    role: desiredRole,
    alreadyAssigned: false,
    persistedTo: 'user_metadata',
  };
}
