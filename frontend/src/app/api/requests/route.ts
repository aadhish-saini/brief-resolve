import { after, NextResponse, type NextRequest } from 'next/server';
import {
  createServerNotification,
  getInitials,
  isSchemaMissingError,
  requireApiAuth,
} from '@/lib/supabase/api-auth';
import { uuidSchema } from '@/lib/validation/api-schemas';

/**
 * GET /api/requests — Lists project requests for the authenticated user (client sent or developer received).
 * POST /api/requests — Client sends a project request to a real registered developer.
 */
export async function GET() {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  try {
    const column = auth.role === 'developer' ? 'developer_id' : 'client_id';
    const { data, error } = await auth.supabase
      .from('project_invitations')
      .select('id, project_id, client_id, developer_id, message, status, created_at, responded_at')
      .eq(column, auth.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json({ ok: true, schemaReady: false, requests: [] }, { status: 200 });
      }
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const rows = data ?? [];
    const projIds = Array.from(new Set(rows.map((r) => r.project_id)));
    const partyIds = Array.from(
      new Set(rows.flatMap((r) => [r.client_id, r.developer_id]).filter(Boolean) as string[])
    );

    const [{ data: projects }, { data: profiles }] = await Promise.all([
      projIds.length
        ? auth.supabase
            .from('projects')
            .select('id, name, description, budget, target_date, status')
            .in('id', projIds)
        : Promise.resolve({ data: [] }),
      partyIds.length
        ? auth.supabase
            .from('profiles')
            .select('user_id, full_name, avatar_url')
            .in('user_id', partyIds)
        : Promise.resolve({ data: [] }),
    ]);

    const projMap = new Map((projects ?? []).map((p) => [p.id, p]));
    const profMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));

    const enriched = rows.map((r) => {
      const p = projMap.get(r.project_id);
      const client = r.client_id ? profMap.get(r.client_id) : null;
      const dev = r.developer_id ? profMap.get(r.developer_id) : null;
      const clientName = client?.full_name || 'Client';
      return {
        id: r.id,
        projectId: r.project_id,
        projectTitle: p?.name || 'Project',
        description: r.message || p?.description || '',
        budgetRange: p?.budget || null,
        timeline: p?.target_date || null,
        clientId: r.client_id,
        clientName,
        clientInitials: getInitials(clientName),
        developerId: r.developer_id,
        developerName: dev?.full_name || 'Developer',
        status: r.status,
        dateReceived: r.created_at,
        respondedAt: r.responded_at,
      };
    });

    return NextResponse.json({ ok: true, schemaReady: true, requests: enriched }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to load requests.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['client']);
  if (!auth.ok) return auth.response;

  let body: { projectId?: unknown; developerId?: unknown; message?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  const developerId = typeof body.developerId === 'string' ? body.developerId.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!projectId || !developerId) {
    return NextResponse.json(
      { ok: false, error: 'Project ID and Developer ID are required.' },
      { status: 400 }
    );
  }

  if (!uuidSchema.safeParse(projectId).success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'This project is stored locally only and does not have a Supabase project UUID yet. Please create a new project saved to Supabase before inviting a developer.',
      },
      { status: 400 }
    );
  }

  if (!uuidSchema.safeParse(developerId).success) {
    return NextResponse.json(
      { ok: false, error: 'Selected developer does not have a valid account ID.' },
      { status: 400 }
    );
  }

  try {
    // Run ownership verification, developer lookup, sender name lookup, and duplicate check in parallel (1 round-trip)
    const [
      { data: project },
      { data: dev },
      { data: existing },
      { data: senderProfile },
    ] = await Promise.all([
      auth.supabase
        .from('projects')
        .select('id, name, client_id, status')
        .eq('id', projectId)
        .eq('client_id', auth.user.id)
        .maybeSingle(),
      auth.supabase
        .from('profiles')
        .select('user_id, full_name, role, account_status')
        .eq('user_id', developerId)
        .eq('role', 'developer')
        .eq('account_status', 'active')
        .maybeSingle(),
      auth.supabase
        .from('project_invitations')
        .select('id, status')
        .eq('project_id', projectId)
        .eq('developer_id', developerId)
        .eq('status', 'pending')
        .maybeSingle(),
      auth.supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', auth.user.id)
        .maybeSingle(),
    ]);

    if (!project) {
      return NextResponse.json(
        { ok: false, error: 'Project not found or not owned by you.' },
        { status: 404 }
      );
    }

    if (!dev) {
      return NextResponse.json(
        { ok: false, error: 'Target developer account not found or inactive.' },
        { status: 404 }
      );
    }

    if (existing) {
      return NextResponse.json(
        { ok: false, error: 'A pending request has already been sent to this developer.' },
        { status: 409 }
      );
    }

    // Insert invitation and update project status in parallel for fast response with full consistency
    const [invRes] = await Promise.all([
      auth.supabase
        .from('project_invitations')
        .insert({
          project_id: projectId,
          client_id: auth.user.id,
          developer_id: developerId,
          message,
          status: 'pending',
        })
        .select('id, project_id, client_id, developer_id, message, status, created_at')
        .single(),
      auth.supabase
        .from('projects')
        .update({ status: 'awaiting_response', updated_at: new Date().toISOString() })
        .eq('id', projectId)
        .eq('client_id', auth.user.id),
    ]);

    const invitation = invRes.data;
    const invErr = invRes.error;

    if (invErr || !invitation) {
      return NextResponse.json(
        { ok: false, error: invErr?.message || 'Unable to send project request.' },
        { status: 500 }
      );
    }

    const senderName = senderProfile?.full_name?.trim() || 'A client';

    // Dispatch developer notification asynchronously after response returns
    after(async () => {
      try {
        await createServerNotification({
          userId: developerId,
          type: 'project_request',
          title: 'New Project Request',
          description: `${senderName} sent you a project invitation for "${project.name}".`,
          href: '/developer/requests',
          projectId,
        });
      } catch {
        // Non-fatal background notification
      }
    });

    return NextResponse.json(
      { ok: true, request: invitation, projectStatus: 'awaiting_response' },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to send request.' },
      { status: 500 }
    );
  }
}
