import 'server-only';
import { auth, currentUser } from '@clerk/nextjs/server';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { logServerEvent } from '@/lib/security/errors';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
import { getRoleHomePath, isValidRole, type UserRole } from '@/lib/supabase/roles';
import {
  createClerkScopedSupabaseClient,
  normalizeClerkIssuer,
  readWorkspaceIdentity,
} from './identity';

function getVerifiedEmail(user: NonNullable<Awaited<ReturnType<typeof currentUser>>>) {
  if (user.primaryEmailAddress?.verification?.status === 'verified') {
    return user.primaryEmailAddress;
  }
  return (
    user.emailAddresses?.find((address) => address.verification?.status === 'verified') ?? null
  );
}

async function checkWorkspaceAccess() {
  const supabase = await createClerkScopedSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Could not open your workspace session. Please sign in again.' },
      { status: 503 }
    );
  }

  const identity = await readWorkspaceIdentity(supabase);
  if (identity.signedIn && !identity.unavailable) return null;

  const status = identity.setupIssue === 'migration_required' ? 'setup'
    : identity.setupIssue === 'jwt_rejected' ? 'auth_sync' : 'connection';
  const query = new URLSearchParams({ status });
  if (identity.diagnosticCode) query.set('code', identity.diagnosticCode);
  return NextResponse.json(
    {
      ok: false,
      error: 'Could not verify your Clerk session with the workspace database.',
      redirectPath: `/auth/select-role?${query}`,
      diagnosticCode: identity.diagnosticCode,
    },
    { status: 503 }
  );
}

export async function assignClerkRole(role: UserRole) {
  const session = await auth();
  const user = session.userId ? await currentUser() : null;
  if (!user || user.id !== session.userId) {
    return NextResponse.json({ ok: false, error: 'Sign in to continue.' }, { status: 401 });
  }
  const email = getVerifiedEmail(user);
  const rawIssuer = session.sessionClaims?.iss;
  if (!email || typeof rawIssuer !== 'string' || !rawIssuer.trim()) {
    logServerEvent('warn', 'CLERK_ASSIGN_ROLE_PRECONDITION_FAILED', {
      hasEmail: Boolean(email),
      hasIssuer: typeof rawIssuer === 'string' && Boolean(rawIssuer.trim()),
    });
    return NextResponse.json(
      { ok: false, error: 'Verify your primary email before continuing.' },
      { status: 403 }
    );
  }
  if (!isSupabaseAdminConfigured()) {
    logServerEvent('error', 'CLERK_ASSIGN_ROLE_ADMIN_MISSING', {});
    return NextResponse.json(
      { ok: false, error: 'Account setup is temporarily unavailable.' },
      { status: 503 }
    );
  }
  const workspaceError = await checkWorkspaceAccess();
  if (workspaceError) return workspaceError;

  const issuer = normalizeClerkIssuer(rawIssuer);
  const { data, error } = await createSupabaseAdminClient()
    .rpc('briefresolve_bind_clerk_profile', {
      p_issuer: issuer,
      p_subject: user.id,
      p_role: role,
      p_email: email.emailAddress,
      p_name: user.fullName || '',
      p_avatar: user.imageUrl,
    })
    .single<{ role: unknown; existing: boolean }>();

  if (error || !isValidRole(data?.role)) {
    const status = error?.code === 'PT409' ? 409 : error?.code === 'PT403' ? 403 : 503;
    if (status === 503) {
      logServerEvent('error', 'CLERK_BIND_PROFILE_RPC_FAILED', {
        code: error?.code,
        message: error?.message,
      });
    }
    return NextResponse.json(
      {
        ok: false,
        code: error?.code === 'PT409' ? 'EXISTING_PROFILE_LINK_REQUIRED' : undefined,
        requiresAccountLink: error?.code === 'PT409',
        error: status === 503 ? 'Account setup is temporarily unavailable.' : error?.message,
      },
      { status }
    );
  }

  return NextResponse.json({
    ok: true,
    role: data.role,
    alreadyAssigned: data.existing,
    redirectPath: getRoleHomePath(data.role),
  });
}

/**
 * ONE-TIME LEGACY MIGRATION VERIFIER ONLY (never used for login or registration).
 *
 * Links an already-authenticated Clerk user to a pre-migration BriefResolve profile
 * ONLY after proving ownership of the legacy Supabase Auth account password via an
 * ephemeral, non-persisted verification request that is immediately revoked.
 *
 * Never links accounts solely on matching email addresses (prevents account takeover).
 */
export async function linkClerkToExistingSupabaseAccount(existingPassword: string) {
  const session = await auth();
  const user = session.userId ? await currentUser() : null;
  if (!user || user.id !== session.userId) {
    return NextResponse.json({ ok: false, error: 'Sign in with Clerk to continue.' }, { status: 401 });
  }

  const email = getVerifiedEmail(user);
  const rawIssuer = session.sessionClaims?.iss;
  if (!email || typeof rawIssuer !== 'string' || !rawIssuer.trim()) {
    return NextResponse.json(
      { ok: false, error: 'Verify your primary email in Clerk before linking your account.' },
      { status: 403 }
    );
  }
  const issuer = normalizeClerkIssuer(rawIssuer);

  const config = getSupabasePublicConfig();
  if (!config || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Account linking is temporarily unavailable.' },
      { status: 503 }
    );
  }

  const workspaceError = await checkWorkspaceAccess();
  if (workspaceError) return workspaceError;

  // Ephemeral, non-persisted client strictly for proving legacy password ownership
  const verifier = createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: verified, error: verifyError } = await verifier.auth.signInWithPassword({
    email: email.emailAddress,
    password: existingPassword,
  });

  if (verifyError || !verified.user) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Could not verify your legacy BriefResolve password. Check your password and try again, or contact support if your previous account used OAuth only.',
      },
      { status: 401 }
    );
  }

  await verifier.auth.signOut().catch(() => {});

  const verifiedEmail = (verified.user.email || '').trim().toLowerCase();
  if (verifiedEmail !== email.emailAddress.trim().toLowerCase()) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Verified account email does not match your primary Clerk email.',
      },
      { status: 403 }
    );
  }

  const { data, error } = await createSupabaseAdminClient()
    .rpc('briefresolve_link_clerk_to_existing_profile', {
      p_issuer: issuer,
      p_subject: user.id,
      p_supabase_user_id: verified.user.id,
      p_email: email.emailAddress,
    })
    .single<{ profile_id: string; role: unknown; linked: boolean }>();

  if (error || !isValidRole(data?.role)) {
    const status =
      error?.code === 'PT409'
        ? 409
        : error?.code === 'PT404'
        ? 404
        : error?.code === 'PT403'
        ? 403
        : 503;
    return NextResponse.json(
      {
        ok: false,
        error: status === 503 ? 'Could not link your existing account right now.' : error?.message,
      },
      { status }
    );
  }

  return NextResponse.json({
    ok: true,
    linked: data.linked,
    role: data.role,
    redirectPath: getRoleHomePath(data.role),
  });
}
