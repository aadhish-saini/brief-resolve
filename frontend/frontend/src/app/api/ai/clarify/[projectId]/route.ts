import { NextResponse, type NextRequest } from 'next/server';
import { isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';
import { apiError } from '@/lib/security/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/ai/clarify/[projectId]
 * Loads an existing AI clarification project owned by the authenticated client so
 * `/client/projects/[projectId]?tab=clarification` can resume cleanly on refresh
 * or direct navigation without duplicating AI sessions or questions.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireApiAuth(['client']);
  if (!auth.ok) return auth.response;

  const { projectId } = await context.params;
  if (!uuidPattern.test(projectId)) {
    return apiError(404, 'NOT_FOUND', 'Project not found.');
  }

  try {
    const { data: row, error } = await auth.supabase
      .from('ai_clarification_projects')
      .select(
        'project_id, owner_id, title, source_request, analysis_mode, analysis_json, answers_json, report_json, rev, updated_at'
      )
      .eq('project_id', projectId)
      .eq('owner_id', auth.user.id)
      .maybeSingle();

    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json(
          { ok: false, schemaReady: false, error: 'Project storage table is not deployed yet.' },
          { status: 404 }
        );
      }
      return apiError(500, 'INTERNAL_ERROR', 'Unable to load project.');
    }

    if (!row) {
      return apiError(404, 'NOT_FOUND', 'Project not found.');
    }

    return NextResponse.json(
      {
        ok: true,
        schemaReady: true,
        persistedTo: 'supabase',
        ownerId: row.owner_id,
        project: {
          id: row.project_id,
          title: row.title,
          source: row.source_request,
          analysis: row.analysis_json,
          answers: row.answers_json ?? {},
          report: row.report_json ?? null,
          rev: row.rev ?? 1,
          updated: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
        },
      },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return apiError(500, 'INTERNAL_ERROR', 'Unable to load project.');
  }
}
