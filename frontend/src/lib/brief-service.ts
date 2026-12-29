import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { analyzeProject, RequestError } from '@/lib/analysis.mjs';
import { finalizeBrief, reconcileScope, updateAnswers } from '@/lib/brief-workflow.mjs';
import { projectRequestLength } from '@/lib/model.mjs';
import { apiError, type ApiErrorCode } from '@/lib/security/errors';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { getSupabaseAdminConfig } from '@/lib/supabase/env';
import type { AiWorkflowAnalysis, AiWorkflowReport } from '@/types/workspace';

type Answers = Record<string, 'yes' | 'no'>;
type BriefRow = {
  project_id: string; owner_id: string; title: string; source_request: string;
  analysis_json: AiWorkflowAnalysis; answers_json: Answers; report_json: AiWorkflowReport | null;
  rev: number; updated_at: string; creation_digest: string | null;
  last_operation: { revision: number; digest: string } | null;
};

const sourceSchema = z.string().trim().min(projectRequestLength.min, 'Enter a short project request.').max(projectRequestLength.max);
export const revisionSchema = z.number().int().positive().max(2_000_000_000);
const modeSchema = z.enum(['standard', 'ai']);
const createSchema = z.object({ title: z.string().trim().max(90).default(''), source: sourceSchema, mode: modeSchema.default('standard') }).strict();
export const answerValue = z.enum(['yes', 'no']);
export const questionId = z.string().regex(/^q[1-9]\d{0,2}$/);
export const submittedAnswers = z.record(questionId, answerValue).refine(value => Object.keys(value).length <= 30, 'Send at most 30 answers.');
export const projectIdSchema = z.string().uuid();
export const scopeSchema = z.object({ revision: revisionSchema, source: sourceSchema, mode: modeSchema.optional() }).strict();

const statuses: Record<number, ApiErrorCode> = {
  400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT',
  413: 'BAD_REQUEST', 415: 'BAD_REQUEST', 422: 'VALIDATION_ERROR', 429: 'RATE_LIMITED',
  502: 'SERVICE_UNAVAILABLE', 503: 'SERVICE_UNAVAILABLE',
};

export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const hashJson = (value: unknown) => digest(JSON.stringify(value));

export function briefAdmin() {
  if (!isSupabaseAdminConfigured()) {
    try {
      getSupabaseAdminConfig();
    } catch (err) {
      console.error('Brief storage admin config error:', err instanceof Error ? err.message : 'invalid server configuration');
    }
    throw new RequestError(503, 'Brief storage is being configured. Try again after setup.');
  }
  return createSupabaseAdminClient();
}

function storeError(error: { code: string; message: string }): never {
  const status = /^PT(400|403|404|409|422)$/.exec(error.code || '');
  if (status) throw new RequestError(Number(status[1]), error.message);
  if (['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42883'].includes(error.code)) {
    throw new RequestError(503, 'Brief storage migration is missing. Contact the workspace administrator.');
  }
  console.error('Brief storage operation failed', error.code || 'connection');
  throw new RequestError(503, 'Could not contact brief storage. Please retry.');
}

export async function readStore<T>(query: PromiseLike<{ data: T | null; error: { code: string; message: string } | null }>): Promise<T | null> {
  const { data, error } = await query;
  if (error) storeError(error);
  return data;
}

export async function workflowResponse(action: () => Promise<Response>) {
  try {
    return await action();
  } catch (error) {
    if (error instanceof RequestError) {
      const headers: Record<string, string> = { 'Cache-Control': 'private, no-store' };
      if (error.retryAfter) headers['Retry-After'] = String(error.retryAfter);
      if (error.status === 401) headers['WWW-Authenticate'] = 'Bearer';
      return apiError(error.status, statuses[error.status] || 'INTERNAL_ERROR', error.message, {
        headers,
        logContext: error.meta,
      });
    }
    return apiError(500, 'INTERNAL_ERROR', 'The brief could not be saved. Please try again.');
  }
}

export function json(data: object, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
}

export async function parseBody<T>(request: NextRequest, schema: z.ZodType<T>): Promise<T> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new RequestError(415, 'Send an application/json request.');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, 'Send a JSON request body.');
  let size = 0;
  let text = '';
  const decoder = new TextDecoder();
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 32_000) {
      void reader.cancel().catch(() => {});
      throw new RequestError(413, 'This request is too large.');
    }
    text += decoder.decode(part.value, { stream: true });
  }
  let value: unknown;
  try { value = JSON.parse(text + decoder.decode()); }
  catch { throw new RequestError(400, 'Invalid JSON request body.'); }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new RequestError(422, parsed.error.issues[0]?.message || 'Check the request and try again.');
  return parsed.data;
}

export function browserMutation(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== request.nextUrl.origin)) {
    throw new RequestError(403, 'Open BriefResolve directly to make this change.');
  }
}

export function briefView(row: BriefRow) {
  return { id: row.project_id, title: row.title, source: row.source_request, analysis: row.analysis_json,
    answers: row.answers_json, report: row.report_json, rev: row.rev, updated: Date.parse(row.updated_at) };
}

export function apiBriefView(row: BriefRow) {
  return { id: row.project_id, title: row.title, source: row.source_request, mode: row.analysis_json.mode,
    revision: row.rev, status: row.report_json ? 'finalized' : 'clarifying',
    confirmedRequirements: row.analysis_json.requirements,
    questions: row.analysis_json.questions.map(question => ({ ...question, answer: row.answers_json[question.id] || null })),
    assumptions: row.analysis_json.assumptions, report: row.report_json, updatedAt: row.updated_at };
}

export async function ownedBrief(owner: string, project: string) {
  if (!projectIdSchema.safeParse(project).success) throw new RequestError(404, 'Brief not found.');
  const row = await readStore(briefAdmin().from('ai_clarification_projects').select('*').eq('project_id', project).eq('owner_id', owner).maybeSingle<BriefRow>());
  if (!row) throw new RequestError(404, 'Brief not found.');
  return row;
}

export async function listOwnedBriefs(owner: string) {
  return await readStore(briefAdmin().from('ai_clarification_projects').select('*').eq('owner_id', owner)
    .order('updated_at', { ascending: false }).limit(100).returns<BriefRow[]>()) || [];
}

export async function workspaceBriefs(rows: BriefRow[]) {
  if (!rows.length) return [];
  const db = briefAdmin();
  const ids = rows.map(row => row.project_id);
  const [projects, packets, activityRows] = await Promise.all([
    readStore(db.from('projects').select('id,assigned_developer_id,status,created_at').in('id', ids)),
    readStore(db.from('project_packets').select('id,project_id,packet_code,current_version,status,shared_with_developer,updated_at').in('project_id', ids)),
    readStore(db.from('project_activities').select('id,project_id,actor_id,activity_type,description,created_at').in('project_id', ids).order('created_at', { ascending: false }).limit(200)),
  ]);
  const packetIds = (packets || []).map(packet => packet.id).filter(Boolean);
  const versionRows = packetIds.length
    ? await readStore(db.from('packet_versions')
        .select('packet_id,version_number,summary_note,overview,objectives,functional_requirements,non_functional_requirements,scope,deliverables,technical_requirements,timeline,budget,assumptions,dependencies,constraints,unresolved_questions,created_by,created_at')
        .in('packet_id', packetIds)
        .order('version_number', { ascending: true }))
    : [];

  const projectMap = new Map((projects || []).map(project => [project.id, project]));
  const packetMap = new Map((packets || []).map(packet => [packet.project_id, packet]));
  const versionsByPacket = new Map<string, typeof versionRows>();
  for (const v of versionRows || []) {
    const list = versionsByPacket.get(v.packet_id) || [];
    list.push(v);
    versionsByPacket.set(v.packet_id, list);
  }
  const activitiesByProject = new Map<string, typeof activityRows>();
  for (const a of activityRows || []) {
    const list = activitiesByProject.get(a.project_id) || [];
    if (list.length < 30) list.push(a);
    activitiesByProject.set(a.project_id, list);
  }

  const profileIds = [...new Set([
    ...(projects || []).flatMap(project => project.assigned_developer_id ? [project.assigned_developer_id] : []),
    ...(versionRows || []).flatMap(v => v.created_by ? [v.created_by] : []),
    ...(activityRows || []).flatMap(a => a.actor_id ? [a.actor_id] : []),
  ])];
  const profileRows = profileIds.length ? await readStore(db.from('profiles').select('user_id,full_name').in('user_id', profileIds)) : [];
  const names = new Map((profileRows || []).map(profile => [profile.user_id, profile.full_name]));

  return rows.map(row => {
    const project = projectMap.get(row.project_id);
    const packet = packetMap.get(row.project_id);
    const pVersions = packet ? (versionsByPacket.get(packet.id) || []) : [];
    const pActivities = activitiesByProject.get(row.project_id) || [];
    return { ...briefView(row), workspace: {
      assignedDeveloperId: project?.assigned_developer_id || null,
      assignedDeveloperName: names.get(project?.assigned_developer_id) || null,
      packetCode: packet?.packet_code,
      packetVersion: packet?.current_version,
      packetStatus: packet?.status,
      packetUpdatedAt: packet?.updated_at,
      shared: packet?.shared_with_developer || false,
      createdAt: project?.created_at,
      packetVersions: pVersions.map(v => ({
        version: v.version_number,
        createdAt: v.created_at,
        note: v.summary_note || 'Saved packet version',
        author: (v.created_by && names.get(v.created_by)) || 'Client',
        sections: {
          overview: v.overview || '',
          objectives: v.objectives || [],
          functionalRequirements: v.functional_requirements || [],
          nonFunctionalRequirements: v.non_functional_requirements || [],
          scope: v.scope || [],
          deliverables: v.deliverables || [],
          technicalRequirements: v.technical_requirements || [],
          timeline: v.timeline || 'To be confirmed with developer',
          budget: v.budget || '',
          assumptions: v.assumptions || [],
          dependencies: v.dependencies || [],
          constraints: v.constraints || [],
          unresolvedQuestions: v.unresolved_questions || [],
          clientApprovalNote: v.summary_note || '',
        },
      })),
      activities: pActivities.map(a => ({
        id: a.id,
        type: a.activity_type,
        description: a.description,
        actor: (a.actor_id && names.get(a.actor_id)) || 'Workspace member',
        createdAt: a.created_at,
      })),
    } };
  });
}

export async function createBrief(request: NextRequest, owner: string, publicApi = false) {
  const input = await parseBody(request, createSchema);
  const suppliedKey = request.headers.get('idempotency-key');
  if ((publicApi && !suppliedKey) || (suppliedKey && !/^[a-zA-Z0-9_.:-]{8,128}$/.test(suppliedKey))) {
    throw new RequestError(400, 'Send an Idempotency-Key with 8–128 letters, digits, periods, or dashes.');
  }
  const key = suppliedKey || randomUUID();
  const fingerprint = hashJson(input);
  const admin = briefAdmin();
  const existing = await readStore(admin.from('ai_clarification_projects').select('*').eq('owner_id', owner).eq('creation_key', key).maybeSingle<BriefRow>());
  if (existing) {
    if (existing.creation_digest !== fingerprint) throw new RequestError(409, 'This idempotency key belongs to a different request.');
    return { row: existing, created: false };
  }
  const limited = await enforceRateLimit(request, input.mode === 'ai' ? RATE_LIMIT_RULES.ai : RATE_LIMIT_RULES.mutation, owner);
  if (limited) throw new RequestError(429, 'Too many requests. Please wait and try again.', Number(limited.headers.get('Retry-After')));
  const analysis = await analyzeProject(input.source, input.mode, owner);
  const result = await readStore(admin.rpc('briefresolve_create_brief', { p_actor: owner, p_key: key, p_digest: fingerprint,
    p_title: input.title || analysis.title || 'New project', p_source: input.source, p_analysis: analysis })) as { brief: BriefRow; created: boolean } | null;
  if (!result) throw new RequestError(503, 'Brief storage did not confirm the save. Please retry.');
  return { row: result.brief, created: result.created };
}

function replayed(row: BriefRow, revision: number, fingerprint: string) {
  if (row.last_operation?.revision === revision && row.last_operation.digest === fingerprint) return true;
  if (row.rev !== revision) throw new RequestError(409, 'The brief changed. Reload it and try again.');
  return false;
}

async function save(row: BriefRow, fingerprint: string, plan: object) {
  const updated = await readStore(briefAdmin().rpc('briefresolve_save_brief', { p_actor: row.owner_id, p_project: row.project_id,
    p_revision: row.rev, p_digest: fingerprint, p_plan: plan })) as BriefRow | null;
  if (!updated) throw new RequestError(503, 'Brief storage did not confirm the save. Please retry.');
  return updated;
}

export async function saveAnswers(row: BriefRow, revision: number, answers: Answers, finalize = false) {
  const sorted = Object.fromEntries(Object.entries(answers).sort(([a], [b]) => a.localeCompare(b)));
  const fingerprint = hashJson(['answers', sorted, finalize]);
  if (replayed(row, revision, fingerprint)) return row;
  if (row.report_json) {
    if (finalize && Object.keys(answers).length === 0) return row;
    throw new RequestError(409, 'This brief is already finalized. Revise the scope to reopen it.');
  }
  const brief = briefView(row);
  const nextAnswers = updateAnswers(brief, sorted);
  const report = finalize ? finalizeBrief(brief, nextAnswers) : null;
  if (!finalize && Object.entries(sorted).every(([id, value]) => row.answers_json[id] === value)) return row;
  return save(row, fingerprint, { action: 'answers', answers: nextAnswers, report });
}

export async function reviseScope(row: BriefRow, revision: number, source: string, mode?: 'ai' | 'standard') {
  const method = mode || row.analysis_json.mode;
  const fingerprint = hashJson(['scope', source, method]);
  if (replayed(row, revision, fingerprint)) return row;
  if (row.source_request === source && row.analysis_json.mode === method) throw new RequestError(422, 'Change the source request before saving a scope revision.');
  const analysis = await analyzeProject(source, method, row.owner_id);
  const plan = reconcileScope(briefView(row), analysis);
  return save(row, fingerprint, { action: 'scope', source, ...plan });
}

export async function scopeHistory(project: string) {
  return await readStore(briefAdmin().from('brief_scope_revisions').select('revision,previous_source,source,diff,created_at')
    .eq('project_id', project).order('revision', { ascending: false }).limit(25)) || [];
}
