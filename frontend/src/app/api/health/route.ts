import { NextResponse } from 'next/server';
import { usesClerk } from '@/lib/auth/provider';
import { getSupabasePublicConfig, isSupabaseAdminConfigured } from '@/lib/supabase/env';

/**
 * GET /api/health
 * Minimal public uptime/health check.
 * Never exposes API keys, project URLs, table schemas, or internal stack traces.
 */
export async function GET() {
  const supabaseConfig = getSupabasePublicConfig();
  const clerkEnabled = usesClerk();
  let databaseReachable = false;
  let workspaceStatus = 'unconfigured';

  if (supabaseConfig) {
    const url = supabaseConfig.url.replace(/\/+$/, '');
    const apikey = supabaseConfig.publishableKey;
    const [auth, workspace] = await Promise.allSettled([
      fetch(`${url}/auth/v1/health`, { headers: { apikey }, signal: AbortSignal.timeout(2500), cache: 'no-store' }),
      clerkEnabled ? fetch(`${url}/rest/v1/rpc/briefresolve_workflow_ready`, {
        method: 'POST', headers: { apikey, 'Content-Type': 'application/json' }, body: '{}',
        signal: AbortSignal.timeout(2500), cache: 'no-store',
      }) : Promise.resolve(null),
    ]);
    databaseReachable = auth.status === 'fulfilled' && auth.value.ok;
    if (clerkEnabled) {
      const result = workspace.status === 'fulfilled' ? workspace.value : null;
      const body = result?.status === 404 ? await result.json().catch(() => null) : null;
      workspaceStatus = result?.ok ? 'ready' : body?.code === 'PGRST202' ? 'migration_required' : 'unavailable';
    }
  }

  const aiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      !process.env.GEMINI_API_KEY.trim().startsWith('YOUR_')
  );

  const clerkReady = !clerkEnabled || Boolean(process.env.CLERK_SECRET_KEY?.trim() && isSupabaseAdminConfigured() && workspaceStatus === 'ready');
  const healthy = clerkReady && (supabaseConfig ? databaseReachable : !clerkEnabled);

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        auth: clerkEnabled ? 'clerk' : supabaseConfig ? 'supabase' : 'unconfigured',
        supabase: supabaseConfig ? (databaseReachable ? 'up' : 'unreachable') : 'unconfigured',
        workspace: clerkEnabled ? workspaceStatus : undefined,
        ai: aiConfigured ? 'configured' : 'unconfigured',
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    }
  );
}
