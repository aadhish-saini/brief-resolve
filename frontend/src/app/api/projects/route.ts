import { NextResponse, type NextRequest } from 'next/server';
import { isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';
import { formatZodErrors, projectCreateSchema } from '@/lib/validation/api-schemas';

/**
 * GET /api/projects — Lists projects authorized for the authenticated user (RLS + explicit scoping).
 * POST /api/projects — Creates a new project (Client role only).
 */
export async function GET() {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  try {
    const query = auth.supabase
      .from('projects')
      .select(
        'id, client_id, assigned_developer_id, name, description, category, status, progress, target_date, budget, created_at, updated_at'
      )
      .order('updated_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json({ ok: true, schemaReady: false, projects: [] }, { status: 200 });
      }
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const projects = data ?? [];
    const userIds = Array.from(
      new Set(
        projects
          .flatMap((p) => [p.client_id, p.assigned_developer_id])
          .filter(Boolean) as string[]
      )
    );

    const projectIds = projects.map((p) => p.id);

    const [{ data: profiles }, { data: convs }] = await Promise.all([
      userIds.length
        ? auth.supabase
            .from('profiles')
            .select('user_id, full_name, avatar_url, email')
            .in('user_id', userIds)
        : Promise.resolve({ data: [] }),
      projectIds.length
        ? auth.supabase
            .from('conversations')
            .select('id, project_id, client_id, developer_id')
            .in('project_id', projectIds)
        : Promise.resolve({ data: [] }),
    ]);

    const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));
    const convByProject = new Map<string, string>();
    for (const c of convs ?? []) {
      if (c.project_id && (c.client_id === auth.user.id || c.developer_id === auth.user.id)) {
        if (!convByProject.has(c.project_id)) {
          convByProject.set(c.project_id, c.id);
        }
      }
    }

    const enriched = projects.map((p) => {
      const client = p.client_id ? profileMap.get(p.client_id) : null;
      const dev = p.assigned_developer_id ? profileMap.get(p.assigned_developer_id) : null;
      return {
        ...p,
        clientName: client?.full_name || 'Client',
        clientAvatarUrl: client?.avatar_url ?? null,
        developerName: dev?.full_name || null,
        developerAvatarUrl: dev?.avatar_url ?? null,
        conversationId: convByProject.get(p.id) ?? null,
      };
    });

    return NextResponse.json({ ok: true, schemaReady: true, projects: enriched }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to load projects.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['client']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, 'BAD_REQUEST', 'Invalid request body.');
  }

  const parsed = projectCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(422, 'VALIDATION_ERROR', 'Invalid project details.', {
      details: formatZodErrors(parsed.error),
    });
  }

  const { name, description, category, budget, targetDate, initialMessage } = parsed.data;

  try {
    const { data: project, error } = await auth.supabase
      .from('projects')
      .insert({
        client_id: auth.user.id,
        name,
        description,
        category,
        status: 'draft',
        budget,
        target_date: targetDate,
      })
      .select()
      .single();

    if (error || !project) {
      return NextResponse.json(
        { ok: false, error: error?.message || 'Unable to create project.' },
        { status: 500 }
      );
    }

    // Store initial project inputs & seed initial draft packet
    await Promise.all([
      auth.supabase.from('project_inputs').insert({
        project_id: project.id,
        description,
        pasted_conversation: initialMessage,
        created_by: auth.user.id,
      }),
      auth.supabase.from('project_packets').insert({
        project_id: project.id,
        packet_code: `BR-${String(project.id).slice(0, 6).toUpperCase()}`,
        status: 'draft',
        current_version: 1,
        shared_with_developer: false,
      }),
      auth.supabase.from('project_activities').insert({
        project_id: project.id,
        actor_id: auth.user.id,
        activity_type: 'project_created',
        description: `Created project "${name}".`,
      }),
    ]);

    return NextResponse.json({ ok: true, project }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to create project.' },
      { status: 500 }
    );
  }
}
