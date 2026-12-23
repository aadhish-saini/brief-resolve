import { NextResponse, type NextRequest } from 'next/server';

export interface RateLimitRule {
  id: string;
  limit: number;
  windowSeconds: number;
}

/**
 * Configurable rate-limit categories. Can be overridden via server env vars
 * without code changes (e.g., `RL_AI_LIMIT=10`, `RL_CHAT_LIMIT=60`).
 */
function readEnvLimit(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const RATE_LIMIT_RULES = {
  auth: {
    id: 'auth',
    limit: readEnvLimit('RL_AUTH_LIMIT', 15),
    windowSeconds: 60,
  },
  ai: {
    id: 'ai',
    limit: readEnvLimit('RL_AI_LIMIT', 8),
    windowSeconds: 60,
  },
  search: {
    id: 'search',
    limit: readEnvLimit('RL_SEARCH_LIMIT', 60),
    windowSeconds: 60,
  },
  messaging: {
    id: 'messaging',
    limit: readEnvLimit('RL_CHAT_LIMIT', 45),
    windowSeconds: 60,
  },
  mutation: {
    id: 'mutation',
    limit: readEnvLimit('RL_MUTATION_LIMIT', 30),
    windowSeconds: 60,
  },
  upload: {
    id: 'upload',
    limit: readEnvLimit('RL_UPLOAD_LIMIT', 15),
    windowSeconds: 60,
  },
} as const satisfies Record<string, RateLimitRule>;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend: 'upstash' | 'memory';
}

// Single-instance fallback map (used ONLY when Upstash Redis REST env vars are absent)
const memoryStore = new Map<string, { count: number; resetAt: number }>();

function cleanupMemory(now: number) {
  if (memoryStore.size < 2000) return;
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.resetAt <= now) memoryStore.delete(key);
  }
}

export function getClientIp(request: NextRequest | Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Checks a rate limit rule using Upstash Redis REST API (distributed, zero SDK dep)
 * when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured;
 * falls back cleanly to an in-process fixed window for local dev / single-node runs.
 */
export async function checkRateLimit(
  rule: RateLimitRule,
  identifier: string
): Promise<RateLimitResult> {
  const bucketKey = `br:rl:${rule.id}:${identifier}`;
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    try {
      const res = await fetch(`${upstashUrl.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', bucketKey],
          ['EXPIRE', bucketKey, String(rule.windowSeconds), 'NX'],
          ['TTL', bucketKey],
        ]),
        signal: AbortSignal.timeout(1500),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data[0]?.result ?? 1);
        const ttl = Math.max(1, Number(data[2]?.result ?? rule.windowSeconds));
        return {
          allowed: count <= rule.limit,
          remaining: Math.max(0, rule.limit - count),
          retryAfterSeconds: ttl,
          backend: 'upstash',
        };
      }
    } catch {
      // Fail over to in-memory limiter if Redis temporarily times out
    }
  }

  const now = Date.now();
  cleanupMemory(now);
  const windowMs = rule.windowSeconds * 1000;
  const existing = memoryStore.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    memoryStore.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, rule.limit - 1),
      retryAfterSeconds: rule.windowSeconds,
      backend: 'memory',
    };
  }

  existing.count += 1;
  const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= rule.limit,
    remaining: Math.max(0, rule.limit - existing.count),
    retryAfterSeconds: retryAfter,
    backend: 'memory',
  };
}

/**
 * Returns a standardized HTTP 429 response with `Retry-After` when exceeded,
 * or `null` if the request is allowed.
 */
export async function enforceRateLimit(
  request: NextRequest | Request,
  rule: RateLimitRule,
  userId?: string | null
): Promise<NextResponse | null> {
  // Prefer verified user UUID so rotating query params cannot bypass limits
  const id = userId ? `u:${userId}` : `ip:${getClientIp(request)}`;
  const result = await checkRateLimit(rule, id);

  if (result.allowed) return null;

  return NextResponse.json(
    {
      ok: false,
      error: 'Too many requests. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(result.retryAfterSeconds),
        'X-RateLimit-Remaining': '0',
      },
    }
  );
}
