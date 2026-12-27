import 'server-only';
import { auth, currentUser } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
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
    return NextResponse.json({ ok: false, error: status === 503 ? 'Account setup is temporarily unavailable.' : error?.message }, { status });
  }
  return NextResponse.json({ ok: true, role: data.role, alreadyAssigned: data.existing, redirectPath: getRoleHomePath(data.role) });
}
