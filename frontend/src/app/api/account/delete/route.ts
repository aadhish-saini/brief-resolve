import { NextResponse, type NextRequest } from 'next/server';
import { readNativeSession, readWorkspaceIdentity } from '@/lib/auth/identity';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';

export async function DELETE(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== request.nextUrl.origin)) {
    return NextResponse.json({ ok: false, error: 'Open BriefResolve directly to delete your account.' }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (body?.confirmation !== 'DELETE') {
    return NextResponse.json({ ok: false, error: 'Type DELETE to confirm.' }, { status: 400 });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const session = await readNativeSession(supabase);
    const identity = await readWorkspaceIdentity(supabase);
    if (!session || !identity.verified || identity.unavailable) {
      return NextResponse.json({ ok: false, error: 'Verify your sign-in to delete your account.' }, { status: 403 });
    }
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth, session.userId);
    if (limited) return limited;
    const { error } = await createSupabaseAdminClient().auth.admin.deleteUser(session.userId);
    if (!error) {
      await supabase.auth.signOut({ scope: 'local' });
      return NextResponse.json({ ok: true });
    }
  } catch {
    // Deleting the sign-in and its linked profile is one database cascade.
  }
  return NextResponse.json({ ok: false, error: 'Could not delete your account. Please retry.' }, { status: 503 });
}
