export type UserRole = 'client' | 'developer';

export type RoleResolutionSource = 'profile' | 'app_metadata' | 'user_metadata' | 'unset';

export function getRoleHomePath(role: UserRole | null | undefined): string {
  return role === 'developer' ? '/developer/dashboard' : '/client/dashboard';
}

export function isValidRole(value: unknown): value is UserRole {
  return value === 'client' || value === 'developer';
}

export function formatRoleLabel(role: UserRole): string {
  return role === 'developer' ? 'Developer' : 'Client';
}

/**
 * Single authoritative role resolution rule shared across middleware, server layouts,
 * Route Handlers, and client auth helpers.
 *
 * Precedence:
 *   0. If `app_metadata.role_pending === true`, the DB trigger inserted a placeholder
 *      for a brand-new OAuth account whose chosen role has not yet been bound —
 *      treat as `unset` so the callback or `/auth/select-role` can lock it ONCE.
 *   1. `public.profiles.role` — authoritative DB column protected from self-UPDATE.
 *   2. `user.app_metadata.role` — server-only JWT claim (cannot be edited by browser).
 *   3. `user.user_metadata.intended_role` — ONLY used when `profiles` table/row is not
 *      available yet (never overrides a real DB profile or trusted `app_metadata`).
 */
export function resolveAuthoritativeRole(params: {
  profileRole?: unknown;
  appMetadata?: Record<string, unknown> | null;
  userMetadata?: Record<string, unknown> | null;
  profileRowFound?: boolean;
}): { role: UserRole | null; source: RoleResolutionSource } {
  if (params.appMetadata?.role_pending === true) {
    return { role: null, source: 'unset' };
  }

  if (isValidRole(params.profileRole)) {
    return { role: params.profileRole, source: 'profile' };
  }

  if (isValidRole(params.appMetadata?.role)) {
    return { role: params.appMetadata.role, source: 'app_metadata' };
  }

  if (!params.profileRowFound && isValidRole(params.userMetadata?.intended_role)) {
    return { role: params.userMetadata.intended_role, source: 'user_metadata' };
  }

  return { role: null, source: 'unset' };
}
