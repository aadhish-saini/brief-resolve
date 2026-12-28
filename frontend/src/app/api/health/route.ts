import { NextResponse } from 'next/server';
import { aiConfigured } from '@/lib/analysis.mjs';
import { isAuthEmailConfigured } from '@/lib/auth/email';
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
    if (error) return status === 401 || status === 403 ? 'server_key_invalid' : 'unavailable';
    const { data: authReady, error: authError } = await createSupabaseAdminClient()
      .rpc('briefresolve_email_auth_ready').abortSignal(AbortSignal.timeout(2500));
    if (authError) return authError.code === 'PGRST202' || authError.code === '42883'
      ? 'auth_migration_required' : 'unavailable';
    return authReady === true ? 'ready' : 'auth_migration_required';
  } catch {
    return 'unavailable';
  }
}

/**
 * GET /api/health
 * Minimal public uptime/health check.
 * Never exposes API keys, project URLs, table schemas, or internal stack traces.
 */
export async function GET() {
  const supabaseConfig = getSupabasePublicConfig();
  const emailConfigured = isAuthEmailConfigured();
  let databaseReachable = false;
  let workspaceStatus = 'unconfigured';

  if (supabaseConfig) {
    const url = supabaseConfig.url.replace(/\/+$/, '');
    const apikey = supabaseConfig.publishableKey;
    try {
      const result = await fetch(`${url}/rest/v1/rpc/briefresolve_workflow_ready`, {
        method: 'POST',
        headers: { apikey, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(2500),
        cache: 'no-store',
      });
      const body = result.status === 404 ? await result.json().catch(() => null) : null;
      databaseReachable = Boolean(result.ok || body?.code === 'PGRST202');
      workspaceStatus = result.ok
        ? await checkWorkspaceStorage()
        : body?.code === 'PGRST202' ? 'migration_required' : 'unavailable';
    } catch {
      databaseReachable = false;
      workspaceStatus = 'unavailable';
    }
  }

  const healthy = emailConfigured && databaseReachable && workspaceStatus === 'ready';
  const commitSha = process.env.VERCEL_GIT_COMMIT_SHA ?? '';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      release: /^[0-9a-f]{40}$/.test(commitSha) ? commitSha.slice(0, 7) : null,
      services: {
        auth: supabaseConfig ? 'supabase_jwt' : 'unconfigured',
        authEmail: emailConfigured ? 'configured' : 'sender_required',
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
