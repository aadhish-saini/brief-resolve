import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { RequestError } from '@/lib/analysis.mjs';
import { answerValue, briefAdmin, browserMutation, json, parseBody, projectIdSchema, readStore, revisionSchema, workflowResponse } from '@/lib/brief-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { requireApiAuth, type ApiAuthSuccess } from '@/lib/supabase/api-auth';
import type { AiWorkflowReport } from '@/types/workspace';

export const runtime = 'nodejs';
type Context = { params: Promise<{ projectId: string }> };
const flagSchema = z.object({ revision: revisionSchema, requirement: z.number().int().min(0).max(37),
  requestId: z.string().uuid(), question: z.string().trim().min(5).max(350)
    .refine(text => /^(?:am|are|can|could|did|do|does|has|have|is|may|must|shall|should|was|were|will|would)\b/i.test(text) && text.endsWith('?'),
      'Use a Yes/No question ending in a question mark.') }).strict();
const resolveSchema = z.object({ id: z.string().uuid(), decision: answerValue, resolution: z.string().trim().min(3).max(500) }).strict();

async function authorizedProject(auth: ApiAuthSuccess, context: Context) {
  const id = (await context.params).projectId;
  if (!projectIdSchema.safeParse(id).success) throw new RequestError(404, 'Project not found.');
  const column = auth.role === 'client' ? 'client_id' : 'assigned_developer_id';
  const row = await readStore(auth.supabase.from('projects').select('id,assigned_developer_id').eq('id', id).eq(column, auth.user.id).maybeSingle<{ id: string; assigned_developer_id: string | null }>());
  if (!row) throw new RequestError(404, 'Project not found.');
  return { id, assigned: Boolean(row.assigned_developer_id) };
}

export async function GET(_request: NextRequest, context: Context) {
  return workflowResponse(async () => {
    const auth = await requireApiAuth(['client', 'developer']);
    if (!auth.ok) return auth.response;
    const project = await authorizedProject(auth, context);
    const db = briefAdmin();
    const [brief, blockers] = await Promise.all([
      readStore(db.from('ai_clarification_projects').select('rev,report_json').eq('project_id', project.id)
        .maybeSingle<{ rev: number; report_json: AiWorkflowReport | null }>()),
      readStore(db.from('brief_kickoff_blockers').select('id,brief_revision,requirement,question,decision,resolution,created_at,resolved_at')
        .eq('project_id', project.id).order('created_at', { ascending: false }).limit(100)),
    ]);
    return json({ ok: true, assigned: project.assigned, revision: brief?.rev ?? null, finalized: Boolean(brief?.report_json),
      requirements: brief?.report_json?.reviewRequirements || brief?.report_json?.confirmed || [], blockers: blockers || [] });
  });
}

export async function POST(request: NextRequest, context: Context) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['developer']);
    if (!auth.ok) return auth.response;
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
    if (limited) return limited;
    const { id } = await authorizedProject(auth, context);
    const input = await parseBody(request, flagSchema);
    const blocker = await readStore(briefAdmin().rpc('briefresolve_flag_blocker', { p_actor: auth.user.id, p_project: id,
      p_revision: input.revision, p_requirement: input.requirement, p_request: input.requestId, p_question: input.question }));
    return json({ ok: true, id: blocker?.id }, 201);
  });
}

export async function PATCH(request: NextRequest, context: Context) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
    if (limited) return limited;
    const project = await authorizedProject(auth, context);
    const input = await parseBody(request, resolveSchema);
    const blocker = await readStore(briefAdmin().rpc('briefresolve_resolve_blocker', { p_actor: auth.user.id, p_project: project.id,
      p_blocker: input.id, p_decision: input.decision, p_resolution: input.resolution }));
    return json({ ok: true, id: blocker?.id });
  });
}
