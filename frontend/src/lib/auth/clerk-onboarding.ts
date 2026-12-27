import 'server-only';
import { auth, currentUser } from '@clerk/nextjs/server';
<<<<<<< HEAD
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
=======
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
import { getRoleHomePath, isValidRole, type UserRole } from '@/lib/supabase/roles';

export async function assignClerkRole(role: UserRole) {
  const session = await auth();
  const user = session.userId ? await currentUser() : null;
  if (!user || user.id !== session.userId) {
    return NextResponse.json({ ok: false, error: 'Sign in to continue.' }, { status: 401 });
  }
  const email = user.primaryEmailAddress;
  const issuer = session.sessionClaims?.iss;
  if (!email || email.verification?.status !== 'verified' || typeof issuer !== 'string') {
    return NextResponse.json({ ok: false, error: 'Verify your primary email before continuing.' }, { status: 403 });
  }
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: 'Account setup is temporarily unavailable.' }, { status: 503 });
  }
  const { data, error } = await createSupabaseAdminClient().rpc('briefresolve_bind_clerk_profile', {
    p_issuer: issuer, p_subject: user.id, p_role: role,
    p_email: email.emailAddress, p_name: user.fullName || '', p_avatar: user.imageUrl,
  }).single<{ role: unknown; existing: boolean }>();
  if (error || !isValidRole(data?.role)) {
    const status = error?.code === 'PT409' ? 409 : error?.code === 'PT403' ? 403 : 503;
<<<<<<< HEAD
    return NextResponse.json({
      ok: false,
      code: error?.code === 'PT409' ? 'EXISTING_PROFILE_LINK_REQUIRED' : undefined,
      requiresAccountLink: error?.code === 'PT409',
      error: status === 503 ? 'Account setup is temporarily unavailable.' : error?.message,
    }, { status });
  }
  return NextResponse.json({ ok: true, role: data.role, alreadyAssigned: data.existing, redirectPath: getRoleHomePath(data.role) });
}

/**
 * Links an authenticated Clerk identity to an existing Supabase Auth profile
 * ONLY after verifying ownership of the existing Supabase Auth account via its
 * password. Never links accounts solely on matching email addresses.
 */
export async function linkClerkToExistingSupabaseAccount(existingPassword: string) {
  const session = await auth();
  const user = session.userId ? await currentUser() : null;
  if (!user || user.id !== session.userId) {
    return NextResponse.json({ ok: false, error: 'Sign in with Clerk to continue.' }, { status: 401 });
  }

  const email = user.primaryEmailAddress;
  const issuer = session.sessionClaims?.iss;
  if (!email || email.verification?.status !== 'verified' || typeof issuer !== 'string') {
    return NextResponse.json({ ok: false, error: 'Verify your primary email in Clerk before linking your account.' }, { status: 403 });
  }

  const config = getSupabasePublicConfig();
  if (!config || !isSupabaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: 'Account linking is temporarily unavailable.' }, { status: 503 });
  }

  // Ephemeral, non-persisted Supabase Auth client strictly for proving password ownership
  const verifier = createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: verified, error: verifyError } = await verifier.auth.signInWithPassword({
    email: email.emailAddress,
    password: existingPassword,
  });

  if (verifyError || !verified.user) {
    return NextResponse.json({
      ok: false,
      error: 'Could not verify your existing BriefResolve password. Check your password and try again. (If your existing account used Google/GitHub OAuth only, set a password first using Supabase Auth mode.)',
    }, { status: 401 });
  }

  // Immediately revoke the ephemeral verification session
  await verifier.auth.signOut().catch(() => {});

  const verifiedEmail = (verified.user.email || '').trim().toLowerCase();
  if (verifiedEmail !== email.emailAddress.trim().toLowerCase()) {
    return NextResponse.json({
      ok: false,
      error: 'Verified account email does not match your primary Clerk email.',
    }, { status: 403 });
  }

  const { data, error } = await createSupabaseAdminClient().rpc('briefresolve_link_clerk_to_existing_profile', {
    p_issuer: issuer,
    p_subject: user.id,
    p_supabase_user_id: verified.user.id,
    p_email: email.emailAddress,
  }).single<{ profile_id: string; role: unknown; linked: boolean }>();

  if (error || !isValidRole(data?.role)) {
    const status = error?.code === 'PT409' ? 409 : error?.code === 'PT404' ? 404 : error?.code === 'PT403' ? 403 : 503;
    return NextResponse.json({
      ok: false,
      error: status === 503 ? 'Could not link your existing account right now.' : error?.message,
    }, { status });
  }

  return NextResponse.json({
    ok: true,
    linked: data.linked,
    role: data.role,
    redirectPath: getRoleHomePath(data.role),
  });
}
=======
    return NextResponse.json({ ok: false, error: status === 503 ? 'Account setup is temporarily unavailable.' : error?.message }, { status });
  }
  return NextResponse.json({ ok: true, role: data.role, alreadyAssigned: data.existing, redirectPath: getRoleHomePath(data.role) });
}
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
