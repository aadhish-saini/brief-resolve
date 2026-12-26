import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { makeReport } from '@/lib/model.mjs';
import { requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const reportRequestSchema = z.object({
  rev: z.number().int().positive(),
  title: z.string().trim().min(1).max(160),
  source: z.string().trim().min(1).max(6000),
  analysis: z.object({
    title: z.string().optional(),
    mode: z.enum(['ai', 'standard']),
    requirements: z.array(
      z.object({
        title: z.string(),
        evidence: z.string(),
        acceptance: z.string().optional().default(''),
        skill: z.string(),
      })
    ),
    questions: z.array(
      z.object({
        id: z.string(),
        prompt: z.string(),
        reason: z.string(),
        yesScope: z.string(),
        noScope: z.string(),
        acceptance: z.string(),
        skill: z.string(),
      })
    ),
    assumptions: z.array(z.string()),
  }),
  answers: z.record(z.string(), z.enum(['yes', 'no'])),
});

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/ai/clarify/[projectId]/report
 * Generates the final structured Project Report using `makeReport()` from brief-resolve-main,
 * validates every question is answered, and persists the finalized report to Supabase when available.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireApiAuth(['client']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  const { projectId } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, 'BAD_REQUEST', 'Invalid JSON request body.');
  }

  const parsed = reportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      400,
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message || 'Invalid clarification report payload.'
    );
  }

  const { rev, title, source, analysis, answers } = parsed.data;
  const unanswered = analysis.questions.some((q) => !answers[q.id]);
  if (unanswered) {
    return apiError(422, 'VALIDATION_ERROR', 'Answer every clarification before saving the report.');
  }

  const report = makeReport({ title, source, analysis, answers });
  const nextRev = rev + 1;
  let persistedTo: 'supabase' | 'local' = 'local';

  if (uuidPattern.test(projectId)) {
    const { data: projectRow } = await auth.supabase
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('client_id', auth.user.id)
      .maybeSingle();

    if (projectRow?.id) {
      persistedTo = 'supabase';
      const included = report.decisions
        .filter((d: { answer: string }) => d.answer === 'yes')
        .map((d: { scope: string }) => d.scope);
      const excluded = report.decisions
        .filter((d: { answer: string }) => d.answer === 'no')
        .map((d: { scope: string }) => d.scope);

      await Promise.allSettled([
        auth.supabase
          .from('ai_clarification_projects')
          .update({
            answers_json: answers,
            report_json: report,
            rev: nextRev,
            updated_at: new Date().toISOString(),
          })
          .eq('project_id', projectId)
          .eq('owner_id', auth.user.id),
        auth.supabase
          .from('projects')
          .update({
            status: 'ready_for_development',
            progress: 100,
            updated_at: new Date().toISOString(),
          })
          .eq('id', projectId)
          .eq('client_id', auth.user.id),
        auth.supabase.from('project_activities').insert({
          project_id: projectId,
          actor_id: auth.user.id,
          activity_type: 'report_saved',
          description: `Final project report saved (${included.length} included, ${excluded.length} deferred).`,
        }),
      ]);

      const { data: packet } = await auth.supabase
        .from('project_packets')
        .select('id, current_version')
        .eq('project_id', projectId)
        .maybeSingle();

      if (packet?.id) {
        const nextVersion = (packet.current_version ?? 0) + 1;
        await Promise.allSettled([
          auth.supabase.from('packet_versions').insert({
            packet_id: packet.id,
            version_number: nextVersion,
            summary_note: 'Finalized from AI clarification decisions',
            overview: `Structured report generated from ${report.decisions.length} clarification decisions.`,
            objectives: report.confirmed.map((c: { title: string }) => c.title),
            functional_requirements: included,
            non_functional_requirements: [],
            scope: included,
            deliverables: included,
            technical_requirements: report.skills,
            timeline: 'To be confirmed with selected developer',
            assumptions: report.assumptions,
            unresolved_questions: [],
            confirmed_items: report.confirmed,
            inferred_items: [],
            unknown_items: excluded,
            created_by: auth.user.id,
          }),
          auth.supabase
            .from('project_packets')
            .update({
              status: 'verified',
              current_version: nextVersion,
              clarification_report: report,
              approved_at: new Date().toISOString(),
              approved_by: auth.user.id,
              updated_at: new Date().toISOString(),
            })
            .eq('id', packet.id),
        ]);
      }
    }
  }

  return NextResponse.json(
    {
      ok: true,
      persistedTo,
      rev: nextRev,
      report,
    },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
  );
}
