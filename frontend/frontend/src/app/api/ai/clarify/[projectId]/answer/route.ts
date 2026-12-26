import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const answerSchema = z.object({
  rev: z.number().int().positive(),
  questionId: z.string().trim().min(1).max(32),
  value: z.enum(['yes', 'no']),
});

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/ai/clarify/[projectId]/answer
 * Persists a single Yes/No clarification answer immediately.
 * Updates Supabase `ai_clarification_projects` when the project is stored in PostgreSQL;
 * returns cleanly for local-mode projects (when schema.sql is not yet deployed).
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

  const parsed = answerSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid answer.');
  }

  const { rev, questionId, value } = parsed.data;
  const nextRev = rev + 1;

  if (uuidPattern.test(projectId)) {
    const { data: existing } = await auth.supabase
      .from('ai_clarification_projects')
      .select('answers_json, rev, report_json')
      .eq('project_id', projectId)
      .eq('owner_id', auth.user.id)
      .maybeSingle();

    if (existing) {
      if (existing.report_json) {
        return apiError(409, 'CONFLICT', 'The report is already saved.');
      }
      const answers = {
        ...((existing.answers_json as Record<string, 'yes' | 'no'>) || {}),
        [questionId]: value,
      };
      await auth.supabase
        .from('ai_clarification_projects')
        .update({
          answers_json: answers,
          rev: (existing.rev ?? rev) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq('project_id', projectId)
        .eq('owner_id', auth.user.id);

      return NextResponse.json({
        ok: true,
        persistedTo: 'supabase',
        questionId,
        value,
        rev: (existing.rev ?? rev) + 1,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    persistedTo: 'local',
    questionId,
    value,
    rev: nextRev,
  });
}
