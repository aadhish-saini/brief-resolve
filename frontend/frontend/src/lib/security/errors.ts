import { NextResponse } from 'next/server';

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface ApiErrorPayload {
  ok: false;
  error: string;
  code: ApiErrorCode;
  details?: Record<string, string[]>;
}

/**
 * Redacts sensitive fields before writing server-side diagnostic logs.
 */
function redactMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const SENSITIVE_KEY = /secret|token|password|key|authorization|cookie|email|message|body/i;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_KEY.test(k)) {
      out[k] = '[REDACTED]';
    } else if (typeof v === 'string' && v.length > 240) {
      out[k] = `${v.slice(0, 240)}...[truncated]`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function logServerEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta?: Record<string, unknown>
) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ? { meta: redactMeta(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.info(line);
}

/**
 * Consistent JSON error response helper that never exposes stack traces.
 */
export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  options?: {
    details?: Record<string, string[]>;
    headers?: Record<string, string>;
    logContext?: Record<string, unknown>;
  }
): NextResponse<ApiErrorPayload> {
  if (status >= 500) {
    logServerEvent('error', code, { status, ...options?.logContext });
  }
  return NextResponse.json(
    {
      ok: false,
      error: message,
      code,
      ...(options?.details ? { details: options.details } : {}),
    },
    { status, headers: options?.headers }
  );
}

/**
 * Safe relative redirect validator (protects against open redirects).
 */
export function getSafeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
