import 'server-only';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { escapeEmailHtml, isResendConfigured } from './config';
import { sendEmail } from './resend';

const DEFAULT_SITE_URL = 'https://aadhishsaini.cv';

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return DEFAULT_SITE_URL;
}

export interface NotificationEmailInput {
  userId: string;
  subject: string;
  heading: string;
  message: string;
  href: string;
  ctaLabel?: string;
}

/**
 * Non-fatal transactional email helper invoked alongside `createServerNotification`.
 * Immediately no-ops when Resend or Supabase Admin is unconfigured so core DB flows
 * and Realtime notifications remain fast and unaffected.
 */
export async function sendUserNotificationEmail(input: NotificationEmailInput): Promise<void> {
  if (!input.userId || !isResendConfigured() || !isSupabaseAdminConfigured()) return;

  try {
    const admin = createSupabaseAdminClient();
    const { data: profile } = await admin
      .from('profiles')
      .select('email, full_name')
      .eq('user_id', input.userId)
      .maybeSingle<{ email: string | null; full_name: string | null }>();

    const to = profile?.email?.trim();
    if (!to || !to.includes('@')) return;

    const greeting = profile?.full_name?.trim()
      ? `Hi ${escapeEmailHtml(profile.full_name.trim())},`
      : 'Hi there,';
    const safeHeading = escapeEmailHtml(input.heading);
    const safeMessage = escapeEmailHtml(input.message);
    const safeCta = escapeEmailHtml(input.ctaLabel || 'Open BriefResolve');
    const relativeHref = input.href.startsWith('/') ? input.href : `/${input.href}`;
    const actionUrl = `${resolveSiteUrl()}${relativeHref}`;

    const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#101828;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #dbe4f0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;background:#0a2a66;color:#ffffff;font-size:18px;font-weight:700;">
          BriefResolve
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <p style="margin:0 0 12px;font-size:14px;color:#475467;">${greeting}</p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#101828;">${safeHeading}</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#344054;">${safeMessage}</p>
          <a href="${escapeEmailHtml(actionUrl)}" style="display:inline-block;padding:11px 18px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">
            ${safeCta}
          </a>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 24px;background:#f8fafc;border-top:1px solid #e4eaf2;font-size:12px;color:#667085;">
          Sent by BriefResolve · Turn messy messages into clear project briefs.
        </td>
      </tr>
    </table>
  </body>
</html>`;

    const text = `${input.heading}\n\n${input.message}\n\n${input.ctaLabel || 'Open BriefResolve'}: ${actionUrl}`;
    const result = await sendEmail({
      to,
      subject: input.subject,
      html,
      text,
    });
    if (!result.ok && result.code === 'EMAIL_SEND_FAILED') {
      console.error('Resend notification delivery failed:', result.error);
    }
  } catch (err) {
    console.error(
      'Notification email skipped:',
      err instanceof Error ? err.message : 'unexpected error'
    );
  }
}
