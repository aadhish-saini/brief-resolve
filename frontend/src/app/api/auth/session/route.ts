import { NextResponse } from 'next/server';
import { readWorkspaceIdentity } from '@/lib/auth/identity';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getRoleHomePath } from '@/lib/supabase/roles';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, authenticated: false, workspaceReady: false }, { status: 503, headers });
  }

  try {
    const identity = await readWorkspaceIdentity(await createSupabaseServerClient());
    const redirectPath = !identity.signedIn ? null : identity.unavailable ? '/auth/select-role'
      : !identity.verified ? '/auth/verify-email' : identity.role ? getRoleHomePath(identity.role) : '/auth/select-role';
    return NextResponse.json({
      configured: true, authenticated: identity.signedIn, provider: identity.provider,
      verified: identity.verified, workspaceReady: identity.verified && !identity.unavailable,
      user: identity.user ? { id: identity.user.id, email: identity.user.email } : null,
      role: identity.role, roleSource: identity.role ? 'profile' : 'unset', redirectPath,
    }, { status: identity.unavailable ? 503 : 200, headers });
  } catch {
    return NextResponse.json({ authenticated: false, workspaceReady: false }, { status: 503, headers });
  }
}
