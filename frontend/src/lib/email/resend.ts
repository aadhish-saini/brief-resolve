import 'server-only';
import { Resend } from 'resend';
import { getResendConfig } from './config';

let cachedClient: { apiKey: string; client: Resend } | null = null;

function getResendClient(): { client: Resend; fromEmail: string } | null {
  const config = getResendConfig();
  if (!config) return null;

  if (!cachedClient || cachedClient.apiKey !== config.apiKey) {
    cachedClient = { apiKey: config.apiKey, client: new Resend(config.apiKey) };
  }

  return { client: cachedClient.client, fromEmail: config.fromEmail };
}

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string | string[];
}

export type SendEmailResult =
  | { ok: true; id: string }
  | { ok: false; code: 'EMAIL_NOT_CONFIGURED' | 'EMAIL_SEND_FAILED'; error: string };

/**
 * Reusable server-only transactional email sender powered by Resend.
 * Never import this module from client components.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const instance = getResendClient();
  if (!instance) {
    return {
      ok: false,
      code: 'EMAIL_NOT_CONFIGURED',
      error: 'Resend email delivery is not configured yet.',
    };
  }

  try {
    const { data, error } = await instance.client.emails.send({
      from: input.from?.trim() || instance.fromEmail,
      to: input.to,
      subject: input.subject,
      html: input.html,
      ...(input.text ? { text: input.text } : {}),
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    });

    if (error || !data?.id) {
      return {
        ok: false,
        code: 'EMAIL_SEND_FAILED',
        error: error?.message || 'Resend did not return a message ID.',
      };
    }

    return { ok: true, id: data.id };
  } catch (err) {
    return {
      ok: false,
      code: 'EMAIL_SEND_FAILED',
      error: err instanceof Error ? err.message : 'Unable to send email via Resend.',
    };
  }
}
