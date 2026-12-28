import { NextResponse, type NextRequest } from 'next/server';
import { readNativeSession } from '@/lib/auth/identity';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getRoleHomePath, isValidRole } from '@/lib/supabase/roles';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== request.nextUrl.origin)) {
    return NextResponse.json({ ok: false, error: 'Open BriefResolve directly to continue.' }, { status: 403 });
  }
  const { role } = (await request.json().catch(() => ({}))) ?? {};
  if (!isValidRole(role)) return NextResponse.json({ ok: false, error: 'Select a valid role.' }, { status: 400 });
  try {
    const session = await readNativeSession(await createSupabaseServerClient());
    if (!session) return NextResponse.json({ ok: false, error: 'Sign in to continue.' }, { status: 401 });
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth, session.userId);
    if (limited) return limited;

    const { data: savedRole, error } = await createSupabaseAdminClient().rpc('briefresolve_assign_native_role', {
      p_user: session.userId, p_session: session.sessionId, p_role: role,
      p_name: typeof session.metadata.full_name === 'string' ? session.metadata.full_name : '',
    });
    if (error?.code === 'PT403') {
      return NextResponse.json({ ok: false, error: 'Verify your email to continue.' }, { status: 403 });
    }
    if (!error && isValidRole(savedRole)) {
      return NextResponse.json({ ok: true, role: savedRole, redirectPath: getRoleHomePath(savedRole) });
    }
  } catch {
    // Return the same recoverable error for configuration and transient database failures.
  }
  return NextResponse.json({ ok: false, error: 'Could not save your account role. Please retry.' }, { status: 503 });
}
