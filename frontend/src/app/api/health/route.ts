import { NextResponse } from 'next/server';
import { aiConfigured } from '@/lib/analysis.mjs';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabasePublicConfig, isSupabaseAdminConfigured } from '@/lib/supabase/env';

async function checkWorkspaceStorage() {
  if (!isSupabaseAdminConfigured()) return 'server_key_required';
  try {
    const { error, status } = await createSupabaseAdminClient()
      .from('brief_api_keys')
      .select('id', { head: true })
      .limit(0)
      .abortSignal(AbortSignal.timeout(2500));
    if (!error) return 'ready';
    return status === 401 || status === 403 ? 'server_key_invalid' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/**
 * GET /api/health
 * Minimal public uptime/health check.
 */
export async function GET() {
  const supabaseConfig = getSupabasePublicConfig();
  let databaseReachable = false;
  let authReachable = false;
  let workspaceStatus = 'unconfigured';

  if (supabaseConfig) {
    const url = supabaseConfig.url.replace(/\/+$/, '');
    const apikey = supabaseConfig.publishableKey;
    const [authRes, workspaceRes] = await Promise.allSettled([
      fetch(`${url}/auth/v1/health`, {
        headers: { apikey },
        signal: AbortSignal.timeout(2500),
        cache: 'no-store',
      }),
      fetch(`${url}/rest/v1/rpc/briefresolve_workflow_ready`, {
        method: 'POST',
        headers: { apikey, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(2500),
        cache: 'no-store',
      }),
    ]);

    authReachable = authRes.status === 'fulfilled' && authRes.value.ok;
    const result = workspaceRes.status === 'fulfilled' ? workspaceRes.value : null;
    const body = result?.status === 404 ? await result.json().catch(() => null) : null;
    databaseReachable = Boolean(result?.ok || body?.code === 'PGRST202');
    workspaceStatus = result?.ok
      ? await checkWorkspaceStorage()
      : body?.code === 'PGRST202'
      ? 'migration_required'
      : 'unavailable';
  }

  const healthy = authReachable && databaseReachable && workspaceStatus === 'ready';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        auth: supabaseConfig ? (authReachable ? 'supabase' : 'unreachable') : 'unconfigured',
        supabase: supabaseConfig ? (databaseReachable ? 'up' : 'unreachable') : 'unconfigured',
        workspace: workspaceStatus,
        ai: aiConfigured() ? 'configured' : 'unconfigured',
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    }
  );
}
