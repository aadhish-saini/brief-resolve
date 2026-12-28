import { NextResponse } from 'next/server';
import { aiConfigured } from '@/lib/analysis.mjs';
import { isClerkConfigured } from '@/lib/auth/provider';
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
 * Never exposes API keys, project URLs, table schemas, or internal stack traces.
 */
export async function GET() {
  const supabaseConfig = getSupabasePublicConfig();
  const clerkEnabled = isClerkConfigured();
  const clerkSecretConfigured = Boolean(process.env.CLERK_SECRET_KEY?.trim());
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

  const authReady = clerkEnabled && clerkSecretConfigured;
  const healthy = authReady && databaseReachable && workspaceStatus === 'ready';
  const commitSha = process.env.VERCEL_GIT_COMMIT_SHA ?? '';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      release: /^[0-9a-f]{40}$/.test(commitSha) ? commitSha.slice(0, 7) : null,
      services: {
        auth: authReady ? 'clerk' : clerkEnabled ? 'clerk_secret_missing' : 'unconfigured',
        oauthProviders: clerkEnabled ? 'clerk_managed_google_and_github' : 'unconfigured',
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
