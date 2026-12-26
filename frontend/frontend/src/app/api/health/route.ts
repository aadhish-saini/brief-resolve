import { NextResponse } from 'next/server';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

/**
 * GET /api/health
 * Minimal public uptime/health check.
 * Never exposes API keys, project URLs, table schemas, or internal stack traces.
 */
export async function GET() {
  const supabaseConfig = getSupabasePublicConfig();
  let databaseReachable = false;

  if (supabaseConfig) {
    try {
      const res = await fetch(`${supabaseConfig.url}/auth/v1/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(2500),
        cache: 'no-store',
      });
      databaseReachable = res.ok;
    } catch {
      databaseReachable = false;
    }
  }

  const aiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      !process.env.GEMINI_API_KEY.trim().startsWith('YOUR_')
  );

  const healthy = supabaseConfig ? databaseReachable : true;

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        supabase: supabaseConfig ? (databaseReachable ? 'up' : 'unreachable') : 'unconfigured',
        ai: aiConfigured ? 'configured' : 'unconfigured',
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    }
  );
}
