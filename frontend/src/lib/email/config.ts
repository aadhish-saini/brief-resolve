export const DEFAULT_RESEND_FROM_EMAIL = 'BriefResolve <noreply@mail.aadhishsaini.cv>';

export interface ResendConfig {
  apiKey: string;
  fromEmail: string;
}

const PLACEHOLDER_PATTERN = /^(your[_-]|replace[_-]|placeholder|xxx|re_your)/i;

/**
 * Resolves server-only Resend configuration from environment variables.
 * Returns null when RESEND_API_KEY is missing or still a placeholder.
 */
export function getResendConfig(
  env: Record<string, string | undefined> = process.env
): ResendConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim() || '';
  if (!apiKey || PLACEHOLDER_PATTERN.test(apiKey)) {
    return null;
  }

  const configuredFrom = env.RESEND_FROM_EMAIL?.trim() || '';
  const fromEmail =
    configuredFrom && !PLACEHOLDER_PATTERN.test(configuredFrom)
      ? configuredFrom
      : DEFAULT_RESEND_FROM_EMAIL;

  return { apiKey, fromEmail };
}

export function isResendConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return getResendConfig(env) !== null;
}

export function escapeEmailHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
