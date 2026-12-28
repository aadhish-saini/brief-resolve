import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { readNativeSession } from '@/lib/auth/identity';
import { emailCodeDigest, isAuthEmailConfigured, sendAuthCode, startEmailChallenge } from '@/lib/auth/email';
import { checkRateLimit, enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { logServerEvent } from '@/lib/security/errors';

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(8).max(72);
const code = z.string().regex(/^\d{6}$/);
const actions = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), email, password: z.string().min(1).max(1024) }),
  z.object({ action: z.literal('signup'), email, password, fullName: z.string().trim().min(1).max(150), acceptTerms: z.literal(true) }),
  z.object({ action: z.literal('verify-signup'), email, code }),
  z.object({ action: z.literal('resend-login') }),
  z.object({ action: z.literal('verify-login'), code }),
  z.object({ action: z.literal('recovery'), email }),
  z.object({ action: z.literal('reset'), email, code, password }),
  z.object({ action: z.literal('logout') }),
]);

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function failure(error: string, status = 400) {
  return reply({ ok: false, error }, status);
}

const unavailable = 'Email verification is temporarily unavailable. Please try again.';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== request.nextUrl.origin)) {
    return failure('This request must come from BriefResolve.', 403);
  }
  const parsed = actions.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure('Check the details you entered and try again.');

  const payload = parsed.data;
  try {
    const supabase = await createSupabaseServerClient();
    if (payload.action === 'logout') {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      return error ? failure('Could not sign out. Please try again.', 503) : reply({ ok: true });
    }
    if (!isSupabaseAdminConfigured() || !isAuthEmailConfigured()) return failure(unavailable, 503);

    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth);
    if (limited) return limited;
    if (payload.action === 'signup' || payload.action === 'recovery') {
      const count = await checkRateLimit({ id: 'auth-email-send', limit: 3, windowSeconds: 600 }, emailCodeDigest('send', payload.email));
      if (!count.allowed) return failure('Please wait before requesting another code.', 429);
    }

    const admin = createSupabaseAdminClient();
    switch (payload.action) {
      case 'login': {
        const { error } = await supabase.auth.signInWithPassword({ email: payload.email, password: payload.password });
        if (error) return failure('Email or password is incorrect, or your email has not been verified.', 401);
        const session = await readNativeSession(supabase);
        if (!session?.usedPassword) return failure('Could not start a password session. Please sign in again.', 401);
        const sent = await startEmailChallenge(session);
        return reply({ ok: true, redirectPath: sent === 'sent' ? '/auth/verify-email' : `/auth/verify-email?delivery=${sent}` });
      }
      case 'signup': {
        const { data, error } = await admin.auth.admin.generateLink({
          type: 'signup', email: payload.email, password: payload.password,
          options: { data: { full_name: payload.fullName } },
        });
        if (error || !data?.properties?.email_otp) return failure('Could not create this account. Try signing in or resetting your password.');
        const sent = await sendAuthCode(payload.email, data.properties.email_otp, 'signup');
        return sent ? reply({ ok: true, requiresEmailVerification: true }) : failure(unavailable, 503);
      }
      case 'verify-signup': {
        const { error } = await supabase.auth.verifyOtp({ email: payload.email, token: payload.code, type: 'signup' });
        if (error) return failure('This code is incorrect or expired.');
        const session = await readNativeSession(supabase);
        if (!session) return failure('Could not start the verified session.', 503);
        const { error: recordError } = await admin.rpc('briefresolve_record_verified_session', {
          p_user: session.userId, p_session: session.sessionId, p_email: session.email,
        });
        if (recordError) {
          await supabase.auth.signOut({ scope: 'local' });
          return failure('Could not prepare this workspace. Please sign in or contact support.', 503);
        }
        return reply({ ok: true, redirectPath: '/auth/select-role' });
      }
      case 'resend-login':
      case 'verify-login': {
        const session = await readNativeSession(supabase);
        if (!session?.usedPassword) return failure('Sign in with your email and password first.', 401);
        if (payload.action === 'resend-login') {
          const sent = await startEmailChallenge(session);
          if (sent === 'rate_limited') return failure('Please wait before requesting another code.', 429);
          return sent === 'sent' ? reply({ ok: true }) : failure(unavailable, 503);
        }

        const { data: checked, error } = await admin.rpc('briefresolve_verify_email_code', {
          p_user: session.userId, p_session: session.sessionId, p_email: session.email,
          p_digest: emailCodeDigest(session.sessionId, payload.code),
        });
        if (error?.code === 'PT403' || error?.code === 'PT409') return failure('Contact support to recover this workspace.', 403);
        if (error) return failure(unavailable, 503);
        return checked ? reply({ ok: true, redirectPath: '/auth/select-role' })
          : failure('The code is incorrect, expired, or used. Request a new code if needed.');
      }
      case 'recovery': {
        const { data } = await admin.auth.admin.generateLink({ type: 'recovery', email: payload.email });
        if (data?.properties?.email_otp) await sendAuthCode(payload.email, data.properties.email_otp, 'recovery');
        return reply({ ok: true });
      }
      case 'reset': {
        const { error } = await supabase.auth.verifyOtp({ email: payload.email, token: payload.code, type: 'recovery' });
        if (error) return failure('This recovery code is incorrect or expired.');
        const { error: updateError } = await supabase.auth.updateUser({ password: payload.password });
        await supabase.auth.signOut({ scope: 'global' });
        return updateError ? failure('Could not update the password. Request a new code and try again.')
          : reply({ ok: true, redirectPath: '/login' });
      }
    }
  } catch {
    logServerEvent('error', 'AUTH_EMAIL_REQUEST_FAILED', { action: payload.action });
    return failure(unavailable, 503);
  }
}
