import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
import { isValidRole, type UserRole } from '@/lib/supabase/roles';
import { logServerEvent } from '@/lib/security/errors';
import { isClerkConfigured, type AuthProviderKind } from './provider';
import { getWorkspaceTokenIssue, inspectClerkTokenSafely } from './workspace-token';

export type WorkspaceUser = Pick<User, 'id' | 'email' | 'user_metadata' | 'app_metadata'>;

export type WorkspaceSetupIssue =
  | 'migration_required'
  | 'clerk_unconfigured'
  | 'jwt_rejected'
  | 'connection'
  | 'account_unavailable';

export type AuthDiagnosticCode =
  | 'AUTH_CLERK_UNCONFIGURED'
  | 'AUTH_TOKEN_MISSING'
  | 'AUTH_TOKEN_EXPIRED'
  | 'AUTH_ROLE_CLAIM_MISSING'
  | 'AUTH_ISSUER_MISSING'
  | 'AUTH_JWT_REJECTED'
  | 'AUTH_RPC_MISSING'
  | 'AUTH_RLS_DENIED'
  | 'AUTH_ACTOR_NULL_LINKED'
  | 'AUTH_ISSUER_MISMATCH'
  | 'AUTH_ACCOUNT_UNAVAILABLE'
  | 'AUTH_DB_CONNECTION';

const VALID_DIAGNOSTIC_CODES = new Set<string>([
  'AUTH_CLERK_UNCONFIGURED',
  'AUTH_TOKEN_MISSING',
  'AUTH_TOKEN_EXPIRED',
  'AUTH_ROLE_CLAIM_MISSING',
  'AUTH_ISSUER_MISSING',
  'AUTH_JWT_REJECTED',
  'AUTH_RPC_MISSING',
  'AUTH_RLS_DENIED',
  'AUTH_ACTOR_NULL_LINKED',
  'AUTH_ISSUER_MISMATCH',
  'AUTH_ACCOUNT_UNAVAILABLE',
  'AUTH_DB_CONNECTION',
]);

export function sanitizeDiagnosticCode(value: string | undefined): AuthDiagnosticCode | undefined {
  return value && VALID_DIAGNOSTIC_CODES.has(value) ? (value as AuthDiagnosticCode) : undefined;
}

function pickDiagnosticCode(
  setupIssue: WorkspaceSetupIssue,
  error: { code?: string } | null
): AuthDiagnosticCode {
  if (setupIssue === 'clerk_unconfigured') return 'AUTH_CLERK_UNCONFIGURED';
  if (setupIssue === 'migration_required') return 'AUTH_RPC_MISSING';
  if (setupIssue === 'account_unavailable') return 'AUTH_ACCOUNT_UNAVAILABLE';
  if (error?.code === '42501') return 'AUTH_RLS_DENIED';
  if (setupIssue === 'jwt_rejected') return 'AUTH_JWT_REJECTED';
  return 'AUTH_DB_CONNECTION';
}

export async function diagnoseNullActorForLinkedUser(params?: {
  linkedProfileId?: string;
}): Promise<AuthDiagnosticCode> {
  try {
    const session = await auth();
    const token = session.userId ? await session.getToken() : null;
    const tokenDiag = inspectClerkTokenSafely(token);
    const code: AuthDiagnosticCode = getWorkspaceTokenIssue(tokenDiag) || 'AUTH_ACTOR_NULL_LINKED';

    logServerEvent('error', 'WORKSPACE_ACTOR_NULL_WHILE_LINKED', {
      diagCode: code,
      hasLinkedProfile: Boolean(params?.linkedProfileId),
      ...tokenDiag,
    });
    return code;
  } catch (err) {
    logServerEvent('error', 'WORKSPACE_ACTOR_DIAG_FAILED', {
      message: err instanceof Error ? err.message : 'diag failed',
    });
    return 'AUTH_ACTOR_NULL_LINKED';
  }
}

export interface ClerkClaims {
  userId: string;
  issuer: string;
}

export type ServerClerkLinkResult =
  | { status: 'signed_out' }
  | {
      status: 'linked';
      profileId: string;
      role: UserRole | null;
      accountStatus: string;
      supabaseUserId: string | null;
    }
  | { status: 'unlinked'; clerkUserId: string; issuer: string }
  | {
      status: 'unavailable';
      setupIssue: WorkspaceSetupIssue;
      diagnosticCode: AuthDiagnosticCode;
      errorMessage?: string;
    };

/**
 * Normalizes a Clerk JWT issuer URL (trims whitespace and trailing slashes) so minor
 * formatting differences never break identity lookups.
 */
export function normalizeClerkIssuer(issuer: string): string {
  return issuer.trim().replace(/\/+$/, '');
}

/**
 * Returns the active Clerk user ID for the current server request, or null if signed out
 * or if Clerk is not configured in the environment.
 */
export async function getActiveClerkUserId(): Promise<string | null> {
  if (!isClerkConfigured()) return null;
  try {
    const session = await auth();
    return session.userId ?? null;
  } catch (err) {
    logServerEvent('warn', 'CLERK_AUTH_READ_FAILED', {
      message: err instanceof Error ? err.message : 'Unable to read Clerk auth state',
    });
    return null;
  }
}

/**
 * Returns verified Clerk `{ userId, issuer }` claims for the active server request.
 */
export async function getActiveClerkClaims(): Promise<ClerkClaims | null> {
  if (!isClerkConfigured()) return null;
  try {
    const session = await auth();
    const rawIssuer = session.sessionClaims?.iss;
    if (!session.userId || typeof rawIssuer !== 'string' || !rawIssuer.trim()) {
      return null;
    }
    return {
      userId: session.userId,
      issuer: rawIssuer,
    };
  } catch (err) {
    logServerEvent('warn', 'CLERK_CLAIMS_READ_FAILED', {
      message: err instanceof Error ? err.message : 'Unable to read Clerk session claims',
    });
    return null;
  }
}

function classifyRpcError(error: { code?: string; message?: string; status?: number }): WorkspaceSetupIssue {
  const code = (error.code ?? '').toUpperCase();
  const message = (error.message ?? '').toLowerCase();
  const status = error.status;

  if (code === 'PGRST202' || code === '42883') return 'migration_required';
  if (
    code === 'PGRST301' ||
    code === 'PGRST302' ||
    code === 'PGRST303' ||
    code === '42501' ||
    status === 401 ||
    status === 403 ||
    message.includes('jwt') ||
    message.includes('no suitable key') ||
    message.includes('wrong key type') ||
    message.includes('permission denied')
  ) {
    return 'jwt_rejected';
  }
  return 'connection';
}

function isTransientRpcError(error: { code?: string; message?: string; status?: number } | null): boolean {
  if (!error) return false;
  const issue = classifyRpcError(error);
  if (issue !== 'connection') return false;
  const status = error.status;
  return status === undefined || status === 0 || status === 429 || status >= 500;
}

/**
 * Server-only lookup of the active Clerk user's linked BriefResolve profile via the
 * service-role `briefresolve_get_clerk_link` RPC.
 *
 * Strictly keyed by the verified Clerk `(iss, sub)` claims from `auth()` — never trusts
 * client-supplied IDs or emails. Used to distinguish:
 *   - new users (genuinely unlinked -> show `/auth/select-role`),
 *   - existing users with a saved role (route directly to dashboard),
 *   - suspended/deleted accounts,
 *   - actual database or Clerk/Supabase sync errors.
 */
export async function resolveServerClerkLink(): Promise<ServerClerkLinkResult> {
  if (!isClerkConfigured()) {
    return { status: 'unavailable', setupIssue: 'clerk_unconfigured', diagnosticCode: 'AUTH_CLERK_UNCONFIGURED' };
  }

  const clerkUserId = await getActiveClerkUserId();
  if (!clerkUserId) {
    return { status: 'signed_out' };
  }

  const claims = await getActiveClerkClaims();
  if (!claims) {
    return {
      status: 'unavailable',
      setupIssue: 'jwt_rejected',
      diagnosticCode: 'AUTH_ISSUER_MISSING',
      errorMessage: 'Active Clerk session is missing issuer claims.',
    };
  }

  if (!isSupabaseAdminConfigured()) {
    return {
      status: 'unavailable',
      setupIssue: 'connection',
      diagnosticCode: 'AUTH_DB_CONNECTION',
      errorMessage: 'Supabase server key is not configured.',
    };
  }

  try {
    const admin = createSupabaseAdminClient();
    const issuer = normalizeClerkIssuer(claims.issuer);
    const candidates = [issuer, `${issuer}/`];

    for (const issuerCandidate of candidates) {
      const { data, error, status } = await admin
        .rpc('briefresolve_get_clerk_link', {
          p_issuer: issuerCandidate,
          p_subject: claims.userId,
        })
        .maybeSingle<{
          profile_id: string;
          supabase_user_id: string | null;
          role: unknown;
          account_status: string;
        }>();

      if (error) {
        const setupIssue = classifyRpcError({
          code: error.code,
          message: error.message,
          status,
        });
        logServerEvent('error', 'CLERK_LINK_LOOKUP_FAILED', {
          code: error.code,
          status,
          message: error.message,
          setupIssue,
        });
        return {
          status: 'unavailable',
          setupIssue,
          diagnosticCode: pickDiagnosticCode(setupIssue, error),
          errorMessage: error.message,
        };
      }

      if (data?.profile_id) {
        return {
          status: 'linked',
          profileId: data.profile_id,
          role: isValidRole(data.role) ? data.role : null,
          accountStatus: data.account_status ?? 'active',
          supabaseUserId: data.supabase_user_id ?? null,
        };
      }
    }

    return { status: 'unlinked', clerkUserId: claims.userId, issuer };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected link lookup failure';
    logServerEvent('error', 'CLERK_LINK_LOOKUP_EXCEPTION', { message });
    return {
      status: 'unavailable', setupIssue: 'connection', diagnosticCode: 'AUTH_DB_CONNECTION', errorMessage: message,
    };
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
      accessToken: async () => {
        try {
          const active = await auth();
          if (!active.userId) return null;
          const token = await active.getToken();
          if (!token) {
            logServerEvent('warn', 'CLERK_GET_TOKEN_EMPTY', {
              context: 'createClerkScopedSupabaseClient',
            });
          }
          return token;
        } catch (err) {
          logServerEvent('warn', 'CLERK_GET_TOKEN_FAILED', {
            context: 'createClerkScopedSupabaseClient',
            message: err instanceof Error ? err.message : 'getToken failed',
          });
          return null;
        }
      },
    });
  } catch (err) {
    logServerEvent('warn', 'CLERK_SCOPED_CLIENT_INIT_FAILED', {
      message: err instanceof Error ? err.message : 'Failed to initialize client',
    });
    return null;
  }
}

/**
 * Resolves the canonical BriefResolve `public.profiles.user_id` UUID for the active
 * Clerk-authenticated request via `public.briefresolve_actor_id()`.
 *
 * Includes a single short retry for transient post-OAuth/network failures and logs
 * structured server diagnostics when Supabase rejects or fails the identity lookup.
 *
 * No Supabase Auth fallback exists — Clerk is the sole identity provider.
 */
export async function readWorkspaceIdentity(supabase: SupabaseClient): Promise<{
  user: WorkspaceUser | null;
  provider: AuthProviderKind | null;
  signedIn: boolean;
  unavailable: boolean;
  setupIssue?: WorkspaceSetupIssue;
  diagnosticCode?: AuthDiagnosticCode;
}> {
  if (!isClerkConfigured()) {
    return {
      user: null,
      provider: null,
      signedIn: false,
      unavailable: true,
      setupIssue: 'clerk_unconfigured',
      diagnosticCode: 'AUTH_CLERK_UNCONFIGURED',
    };
  }

  let session: Awaited<ReturnType<typeof auth>>;
  try {
    session = await auth();
  } catch (err) {
    logServerEvent('warn', 'CLERK_AUTH_READ_FAILED', {
      message: err instanceof Error ? err.message : 'Unable to read Clerk auth state',
    });
    return {
      user: null,
      provider: null,
      signedIn: false,
      unavailable: false,
    };
  }

  if (!session.userId) {
    return {
      user: null,
      provider: null,
      signedIn: false,
      unavailable: false,
    };
  }

  // Inspect Clerk session token metadata BEFORE querying Supabase so missing tokens
  // never silently fall back to the anonymous publishable key.
  let sessionToken: string | null = null;
  try {
    sessionToken = await session.getToken();
  } catch (err) {
    logServerEvent('error', 'WORKSPACE_IDENTITY_GET_TOKEN_FAILED', {
      diagCode: 'AUTH_TOKEN_MISSING',
      message: err instanceof Error ? err.message : 'getToken failed',
    });
    return {
      user: null,
      provider: 'clerk',
      signedIn: true,
      unavailable: true,
      setupIssue: 'jwt_rejected',
      diagnosticCode: 'AUTH_TOKEN_MISSING',
    };
  }

  const tokenDiag = inspectClerkTokenSafely(sessionToken);
  const tokenIssue = getWorkspaceTokenIssue(tokenDiag);
  if (!sessionToken || tokenIssue) {
    const diagnosticCode = tokenIssue || 'AUTH_TOKEN_MISSING';
    logServerEvent('error', 'WORKSPACE_IDENTITY_TOKEN_UNUSABLE', {
      diagCode: diagnosticCode,
      ...tokenDiag,
    });
    return {
      user: null,
      provider: 'clerk',
      signedIn: true,
      unavailable: true,
      setupIssue: 'jwt_rejected',
      diagnosticCode,
    };
  }

  // Send the exact Clerk token inspected above through the Supabase gateway.
  const lookup = () => supabase.rpc('briefresolve_actor_id')
    .setHeader('Authorization', `Bearer ${sessionToken}`)
    .abortSignal(AbortSignal.timeout(5000));
  let { data: profileId, error, status } = await lookup();

  // Single short retry for transient cold-start/network hiccups right after OAuth redirect
  if (error && isTransientRpcError({ ...error, status })) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    ({ data: profileId, error, status } = await lookup());
  }

  if (error) {
    const setupIssue = classifyRpcError({
      code: error.code,
      message: error.message,
      status,
    });
    const diagnosticCode = pickDiagnosticCode(setupIssue, error);
    logServerEvent('error', 'WORKSPACE_IDENTITY_RPC_FAILED', {
      diagCode: diagnosticCode,
      code: error.code,
      status,
      message: error.message,
      setupIssue,
      ...tokenDiag,
    });
    return {
      user: null,
      provider: 'clerk',
      signedIn: true,
      unavailable: true,
      setupIssue,
      diagnosticCode,
    };
  }

  const user: WorkspaceUser | null =
    typeof profileId === 'string'
      ? { id: profileId, app_metadata: {}, user_metadata: {} }
      : null;

  return {
    user,
    provider: 'clerk',
    signedIn: true,
    unavailable: false,
  };
}
