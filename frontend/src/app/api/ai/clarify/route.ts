import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { aiConfigured, analyzeProject, RequestError } from '@/lib/analysis.mjs';
import { projectRequestLength } from '@/lib/model.mjs';
import { isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError, logServerEvent } from '@/lib/security/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const clarifyInputSchema = z.object({
  title: z.string().trim().max(90).optional().default(''),
  source: z
    .string()
    .trim()
    .min(projectRequestLength.min, 'Enter a short phrase describing the project.')
    .max(projectRequestLength.max, `Keep your project request under ${projectRequestLength.max} characters.`),
  mode: z.enum(['ai', 'standard']).default('ai'),
});

/**
 * GET /api/ai/clarify
 * Reports whether live AI analysis (Gemini default, or explicit Groq) is configured.
 */
export async function GET() {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const provider = (process.env.AI_PROVIDER?.trim().toLowerCase() || 'gemini');
  return NextResponse.json(
    {
      ok: true,
      aiAvailable: aiConfigured(),
      provider,
    },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

/**
 * POST /api/ai/clarify
 * Migrated AI Create Project analysis endpoint from brief-resolve-main:
 *   - Requires authenticated Client session (`requireApiAuth(['client'])`)
 *   - Applies rate limiting (`RATE_LIMIT_RULES.ai` for live AI, `mutation` for standard)
 *   - Executes `analyzeProject(source, mode, userId)` (15–30 dynamic Yes/No questions + follow-up batch)
 *   - Saves project + clarification session + draft packet to Supabase when schema.sql is deployed
 *   - Falls back gracefully to returning `persistedTo: 'local'` when tables return PGRST205
 */
export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['client']);
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, 'BAD_REQUEST', 'Invalid JSON request body.');
  }

  const parsed = clarifyInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      400,
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message || 'Check the project details and try again.'
    );
  }

  const { title, source, mode } = parsed.data;

  const limited = await enforceRateLimit(
    request,
    mode === 'ai' ? RATE_LIMIT_RULES.ai : RATE_LIMIT_RULES.mutation,
    auth.user.id
  );
  if (limited) return limited;

  const startedAt = Date.now();
  try {
    const analysis = await analyzeProject(source, mode, auth.user.id);
    const finalTitle = (title || analysis.title || 'New project').trim().slice(0, 90);
    const now = Date.now();

    let projectId: string = `proj-${randomUUID().slice(0, 8)}`;
    let persistedTo: 'supabase' | 'local' = 'local';
    let schemaReady = false;

    // Attempt full Supabase PostgreSQL persistence when schema.sql is deployed
    const { data: inserted, error: insertError } = await auth.supabase
      .from('projects')
      .insert({
        client_id: auth.user.id,
        name: finalTitle,
        description: source.slice(0, 300),
        category: 'AI Clarified Project',
        status: 'in_clarification',
        progress: 15,
      })
      .select('id, created_at, updated_at')
      .single();

    if (!insertError && inserted?.id) {
      projectId = inserted.id;
      persistedTo = 'supabase';
      schemaReady = true;

      const packetCode = `BR-${String(inserted.id).slice(0, 6).toUpperCase()}`;

      await Promise.allSettled([
        auth.supabase.from('project_inputs').insert({
          project_id: inserted.id,
          description: finalTitle,
          pasted_conversation: source,
          created_by: auth.user.id,
        }),
        auth.supabase.from('project_packets').insert({
          project_id: inserted.id,
          packet_code: packetCode,
          status: 'needs_clarification',
          current_version: 1,
          shared_with_developer: false,
        }),
        auth.supabase.from('project_activities').insert({
          project_id: inserted.id,
          actor_id: auth.user.id,
          activity_type: 'ai_clarification_started',
          description:
            mode === 'ai'
              ? `AI generated ${analysis.questions.length} clarification questions.`
              : `Started standard clarification checklist (${analysis.questions.length} questions).`,
        }),
        auth.supabase.from('ai_clarification_projects').insert({
          project_id: inserted.id,
          owner_id: auth.user.id,
          title: finalTitle,
          source_request: source,
          analysis_mode: analysis.mode,
          analysis_json: analysis,
          answers_json: {},
          report_json: null,
          rev: 1,
        }),
      ]);

      // Also populate structured clarification_sessions + clarification_questions if present
      const { data: session } = await auth.supabase
        .from('clarification_sessions')
        .insert({
          project_id: inserted.id,
          status: 'active',
        })
        .select('id')
        .maybeSingle();

      if (session?.id && analysis.questions.length > 0) {
        await auth.supabase.from('clarification_questions').insert(
          analysis.questions.map((q: { prompt: string; reason: string; skill?: string }) => ({
            session_id: session.id,
            project_id: inserted.id,
            category: 'missing',
            question: q.prompt,
            why_needed: q.reason,
            status: 'pending',
            priority: 'high',
          }))
        );
      }
    } else if (insertError && !isSchemaMissingError(insertError)) {
      logServerEvent('warn', 'clarify_supabase_insert_failed', {
        code: insertError.code,
        message: insertError.message,
        userId: auth.user.id,
      });
      return apiError(
        500,
        'INTERNAL_ERROR',
        `Unable to save your project to the database: ${insertError.message}`,
        { logContext: { code: insertError.code, userId: auth.user.id } }
      );
    }

    logServerEvent('info', 'ai_clarify_completed', {
      userId: auth.user.id,
      mode: analysis.mode,
      questionCount: analysis.questions.length,
      persistedTo,
      durationMs: Date.now() - startedAt,
    });

    return NextResponse.json(
      {
        ok: true,
        schemaReady,
        persistedTo,
        ownerId: auth.user.id,
        project: {
          id: projectId,
          title: finalTitle,
          source,
          analysis,
          answers: {},
          report: null,
          rev: 1,
          updated: now,
        },
      },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    if (err instanceof RequestError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        {
          status: err.status,
          headers:
            Number.isSafeInteger(err.retryAfter) && (err.retryAfter ?? 0) > 0
              ? { 'Retry-After': String(err.retryAfter) }
              : undefined,
        }
      );
    }
    return apiError(500, 'INTERNAL_ERROR', 'Unable to analyze project request right now.', {
      logContext: { durationMs: Date.now() - startedAt },
    });
  }
}
