import type { NextRequest } from 'next/server';
import { browserMutation, json, ownedBrief, parseBody, reviseScope, scopeHistory, scopeSchema, workflowResponse, workspaceBriefs } from '@/lib/brief-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { requireApiAuth } from '@/lib/supabase/api-auth';

export const runtime = 'nodejs';
type Context = { params: Promise<{ projectId: string }> };

export async function GET(_request: NextRequest, { params }: Context) {
  return workflowResponse(async () => {
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const row = await ownedBrief(auth.user.id, (await params).projectId);
    const [[project], revisions] = await Promise.all([workspaceBriefs([row]), scopeHistory(row.project_id)]);
    return json({ ok: true, project, revisions });
  });
}

export async function POST(request: NextRequest, { params }: Context) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const { revision, source, mode } = await parseBody(request, scopeSchema);
    const row = await ownedBrief(auth.user.id, (await params).projectId);
    const limited = await enforceRateLimit(request, (mode || row.analysis_json.mode) === 'ai' ? RATE_LIMIT_RULES.ai : RATE_LIMIT_RULES.mutation, auth.user.id);
    if (limited) return limited;
    const updated = await reviseScope(row, revision, source, mode);
    const [[project], revisions] = await Promise.all([workspaceBriefs([updated]), scopeHistory(updated.project_id)]);
    return json({ ok: true, project, revisions });
  });
}
