import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { readWorkspaceIdentity, type WorkspaceUser } from '@/lib/auth/identity';
import type { AuthProviderKind } from '@/lib/auth/provider';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from './admin';
import { isSupabaseConfigured } from './env';
import { createSupabaseServerClient } from './server';
import { resolveAuthoritativeRole, type UserRole } from './roles';

export const STORAGE_BUCKET = 'briefresolve-files';
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
  'application/zip',
  'application/x-zip-compressed',
]);

export interface ApiAuthSuccess {
  ok: true;
  supabase: SupabaseClient;
  user: WorkspaceUser;
  provider: AuthProviderKind;
  role: UserRole;
}

export interface ApiAuthFailure {
  ok: false;
  response: NextResponse;
}

/**
 * Authenticates the API caller and resolves their authoritative database role.
 * Never trusts roles or user IDs supplied from request bodies or query strings.
 */
export async function requireApiAuth(
  allowedRoles?: UserRole[]
): Promise<ApiAuthSuccess | ApiAuthFailure> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'Supabase is not configured.' },
        { status: 503 }
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const { user, provider, signedIn, unavailable, setupIssue, diagnosticCode } =
    await readWorkspaceIdentity(supabase);

  if (!user || !provider || unavailable) {
    const errorMessage = unavailable
      ? setupIssue === 'jwt_rejected'
        ? 'Workspace authentication sync failed. Verify Clerk Third-Party Auth in Supabase.'
        : 'Workspace identity is temporarily unavailable.'
      : signedIn
      ? 'Complete account setup first.'
      : 'Authentication required.';
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: errorMessage,
          ...(setupIssue ? { setupIssue } : {}),
          ...(diagnosticCode ? { diagnosticCode } : {}),
        },
        { status: unavailable ? 503 : signedIn ? 403 : 401 }
      ),
    };
  }

  const appMeta = (user.app_metadata ?? null) as Record<string, unknown> | null;
  const hasLockedJwtRole =
    appMeta?.role_pending !== true &&
    (appMeta?.role === 'client' || appMeta?.role === 'developer');

  let profileRole: unknown = null;
  let profileRowFound = false;

  if (!hasLockedJwtRole) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    profileRole = profile?.role;
    profileRowFound = Boolean(profile) && !profileError;
  }

  const resolved = resolveAuthoritativeRole({
    profileRole,
    appMetadata: appMeta,
    userMetadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
    profileRowFound,
  });

  if (!resolved.role) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'Account role is not assigned yet.' },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(resolved.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'You do not have permission to perform this action.' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, supabase, user, provider, role: resolved.role };
}

/**
 * Inserts a notification for a target user using the server-only admin client
 * when configured (notifications cannot be forged directly from client browsers).
 */
export async function createServerNotification(params: {
  userId: string;
  type: string;
  title: string;
  description: string;
  href: string;
  projectId?: string | null;
  conversationId?: string | null;
}): Promise<void> {
  if (!isSupabaseAdminConfigured() || !params.userId) return;
  try {
    const admin = createSupabaseAdminClient();
    await admin.from('notifications').insert({
      user_id: params.userId,
      notification_type: params.type,
      title: params.title,
      description: params.description,
      href: params.href,
      related_project_id: params.projectId ?? null,
      related_conversation_id: params.conversationId ?? null,
    });
  } catch {
    // Non-fatal; never break core transaction if notifications table is not deployed
  }
}

export function isSchemaMissingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === 'PGRST205' || err.code === '42P01';
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  return parts
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
