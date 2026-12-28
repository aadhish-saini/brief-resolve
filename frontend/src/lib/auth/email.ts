import 'server-only';
import { createHmac, randomInt } from 'node:crypto';
import { getSupabaseAdminConfig } from '@/lib/supabase/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { logServerEvent } from '@/lib/security/errors';

export function isAuthEmailConfigured() {
  const key = process.env.RESEND_API_KEY?.trim();
  const sender = process.env.RESEND_FROM_EMAIL?.trim();
  return Boolean(key && sender && (process.env.VERCEL_ENV !== 'production' || !/@resend\.dev(?:>|$)/i.test(sender)));
}

export async function sendAuthCode(email: string, code: string, purpose: 'signup' | 'login' | 'recovery') {
  if (!isAuthEmailConfigured()) return false;
  const subject = {
    signup: 'Verify your BriefResolve email',
    login: 'Your BriefResolve sign-in code',
    recovery: 'Reset your BriefResolve password',
  }[purpose];

  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL?.trim(), to: [email], subject,
        text: `Your BriefResolve verification code is ${code}.\n\nIf you didn’t request this code, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!result.ok) logServerEvent('warn', 'AUTH_EMAIL_SEND_REJECTED', { status: result.status });
    return result.ok;
  } catch {
    logServerEvent('warn', 'AUTH_EMAIL_SEND_FAILED', {});
    return false;
  }
}

export function emailCodeDigest(sessionId: string, code: string) {
  const secret = process.env.EMAIL_MFA_SECRET?.trim() || getSupabaseAdminConfig().secretKey;
  return createHmac('sha256', secret).update(`briefresolve:email-login:v1:${sessionId}:${code}`).digest('hex');
}

export async function startEmailChallenge(session: { userId: string; sessionId: string; email: string }) {
  const code = randomInt(1_000_000).toString().padStart(6, '0');
  const { data: issued, error } = await createSupabaseAdminClient().rpc('briefresolve_issue_email_code', {
    p_user: session.userId, p_session: session.sessionId, p_digest: emailCodeDigest(session.sessionId, code),
  });
  if (error) {
    logServerEvent('warn', 'AUTH_EMAIL_CODE_ISSUE_FAILED', { code: error.code });
    return 'unavailable';
  }
  if (!issued) return 'rate_limited';
  return await sendAuthCode(session.email, code, 'login') ? 'sent' : 'unavailable';
}
