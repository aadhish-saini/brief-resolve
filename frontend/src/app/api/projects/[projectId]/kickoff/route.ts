import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { RequestError } from '@/lib/analysis.mjs';
import { answerValue, briefAdmin, browserMutation, json, parseBody, projectIdSchema, readStore, revisionSchema, workflowResponse } from '@/lib/brief-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { createServerNotification, requireApiAuth, type ApiAuthSuccess } from '@/lib/supabase/api-auth';
import type { AiWorkflowReport } from '@/types/workspace';

export const runtime = 'nodejs';
type Context = { params: Promise<{ projectId: string }> };
const flagSchema = z.object({ revision: revisionSchema, requirement: z.number().int().min(0).max(37),
  requestId: z.string().uuid(),
  question: z.string().trim().min(5).max(350)
    .refine(text => /^(?:am|are|can|could|did|do|does|has|have|is|may|must|shall|should|was|were|will|would)\b/i.test(text) && text.endsWith('?'),
      'Use a Yes/No question ending in a question mark.'),
  explanation: z.string().trim().max(500).optional() }).strict();
const resolveSchema = z.object({ id: z.string().uuid(), decision: answerValue, resolution: z.string().trim().min(3).max(500) }).strict();

async function authorizedProject(auth: ApiAuthSuccess, context: Context) {
  const id = (await context.params).projectId;
  if (!projectIdSchema.safeParse(id).success) throw new RequestError(404, 'Project not found.');
  const column = auth.role === 'client' ? 'client_id' : 'assigned_developer_id';
  const row = await readStore(auth.supabase.from('projects').select('id,name,client_id,assigned_developer_id').eq('id', id).eq(column, auth.user.id)
    .maybeSingle<{ id: string; name: string | null; client_id: string | null; assigned_developer_id: string | null }>());
  if (!row) throw new RequestError(404, 'Project not found.');
  return {
    id,
    name: row.name?.trim() || 'your project',
    clientId: row.client_id,
    assignedDeveloperId: row.assigned_developer_id,
    assigned: Boolean(row.assigned_developer_id),
  };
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
    const project = await authorizedProject(auth, context);
    const input = await parseBody(request, flagSchema);
    const db = briefAdmin();
    const existing = await readStore(db.from('brief_kickoff_blockers').select('id')
      .eq('project_id', project.id).eq('developer_id', auth.user.id).eq('request_id', input.requestId)
      .maybeSingle<{ id: string }>());
    const blocker = await readStore(db.rpc('briefresolve_flag_blocker', { p_actor: auth.user.id, p_project: project.id,
      p_revision: input.revision, p_requirement: input.requirement, p_request: input.requestId, p_question: input.question })) as {
        id: string;
        requirement?: Record<string, unknown>;
      } | null;
    if (!existing && blocker?.id) {
      if (input.explanation) {
        const nextRequirement = { ...(blocker.requirement || {}), explanation: input.explanation };
        const { error: updateErr } = await db.from('brief_kickoff_blockers').update({ requirement: nextRequirement }).eq('id', blocker.id);
        if (updateErr) {
          console.error('Could not save kickoff blocker explanation', updateErr.code || 'unknown');
        }
      }
      if (project.clientId) {
        const detail = input.explanation ? `${input.question} (${input.explanation})` : input.question;
        await createServerNotification({
          userId: project.clientId,
          type: 'kickoff_blocker',
          title: 'Kickoff blocker flagged',
          description: `A developer flagged a requirement on "${project.name}": ${detail}`.slice(0, 240),
          href: `/client/projects/${project.id}?tab=kickoff`,
          projectId: project.id,
        });
      }
    }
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
    const db = briefAdmin();
    const prior = await readStore(db.from('brief_kickoff_blockers').select('id,question,resolved_at')
      .eq('id', input.id).eq('project_id', project.id)
      .maybeSingle<{ id: string; question: string; resolved_at: string | null }>());
    const blocker = await readStore(db.rpc('briefresolve_resolve_blocker', { p_actor: auth.user.id, p_project: project.id,
      p_blocker: input.id, p_decision: input.decision, p_resolution: input.resolution })) as { id: string } | null;
    if (prior && !prior.resolved_at && project.assignedDeveloperId) {
      await createServerNotification({
        userId: project.assignedDeveloperId,
        type: 'kickoff_resolved',
        title: 'Kickoff blocker resolved',
        description: `The client resolved "${prior.question}" on "${project.name}": ${input.decision === 'yes' ? 'Yes' : 'No'} — ${input.resolution}`.slice(0, 240),
        href: `/developer/projects/${project.id}?tab=kickoff`,
        projectId: project.id,
      });
    }
    return json({ ok: true, id: blocker?.id });
  });
}
