import { NextResponse, type NextRequest } from 'next/server';
import {
  createServerNotification,
  isSchemaMissingError,
  requireApiAuth,
} from '@/lib/supabase/api-auth';

/**
 * GET /api/change-requests?projectId=...
 * POST /api/change-requests — Creates a change request on an authorized project.
 * PATCH /api/change-requests — Updates status & developer response, notifying the counterpart.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const projectId = new URL(request.url).searchParams.get('projectId');
  let query = auth.supabase
    .from('change_requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (projectId) query = query.eq('project_id', projectId);

  const { data, error } = await query;
  if (error) {
    if (isSchemaMissingError(error)) {
      return NextResponse.json(
        { ok: true, schemaReady: false, changeRequests: [] },
        { status: 200 }
      );
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true, schemaReady: true, changeRequests: data ?? [] },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  let body: {
    projectId?: unknown;
    title?: unknown;
    description?: unknown;
    relatedRequirement?: unknown;
    previousRequirement?: unknown;
    newRequirement?: unknown;
    reason?: unknown;
    priority?: unknown;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (!projectId || !title || !description) {
    return NextResponse.json(
      { ok: false, error: 'Project ID, title, and description are required.' },
      { status: 400 }
    );
  }

  const { data: proj } = await auth.supabase
    .from('projects')
    .select('id, name, client_id, assigned_developer_id')
    .eq('id', projectId)
    .maybeSingle();

  if (!proj) {
    return NextResponse.json({ ok: false, error: 'Project not authorized.' }, { status: 403 });
  }

  const priority =
    body.priority === 'high' || body.priority === 'low' ? body.priority : 'medium';

  const { data: item, error } = await auth.supabase
    .from('change_requests')
    .insert({
      project_id: projectId,
      title,
      description,
      related_requirement:
        typeof body.relatedRequirement === 'string' && body.relatedRequirement.trim()
          ? body.relatedRequirement.trim()
          : 'General Scope',
      previous_requirement:
        typeof body.previousRequirement === 'string' ? body.previousRequirement.trim() : null,
      new_requirement:
        typeof body.newRequirement === 'string' ? body.newRequirement.trim() : null,
      reason: typeof body.reason === 'string' ? body.reason.trim() : '',
      priority,
      status: 'submitted',
      submitted_by: auth.user.id,
    })
    .select()
    .single();

  if (error || !item) {
    return NextResponse.json(
      { ok: false, error: error?.message || 'Unable to create change request.' },
      { status: 500 }
    );
  }

  const recipientId =
    proj.client_id === auth.user.id ? proj.assigned_developer_id : proj.client_id;
  if (recipientId) {
    await createServerNotification({
      userId: recipientId,
      type: 'change_request',
      title: 'New Change Request',
      description: `"${title}" was submitted on "${proj.name}".`,
      href:
        auth.role === 'client'
          ? `/developer/projects/${projectId}`
          : `/client/projects/${projectId}`,
      projectId,
    });
  }

  return NextResponse.json({ ok: true, changeRequest: item }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  let body: { id?: unknown; status?: unknown; response?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id : '';
  const status = typeof body.status === 'string' ? body.status : '';
  if (!id || !['under_review', 'approved', 'rejected', 'completed'].includes(status)) {
    return NextResponse.json({ ok: false, error: 'Invalid change request update.' }, { status: 400 });
  }

  const { data: cr } = await auth.supabase
    .from('change_requests')
    .select('id, project_id, title, submitted_by')
    .eq('id', id)
    .maybeSingle();

  if (!cr) {
    return NextResponse.json({ ok: false, error: 'Change request not found.' }, { status: 404 });
  }

  const now = new Date().toISOString();
  const { data, error } = await auth.supabase
    .from('change_requests')
    .update({
      status,
      developer_response: typeof body.response === 'string' ? body.response.trim() : undefined,
      resolved_at: ['approved', 'rejected', 'completed'].includes(status) ? now : null,
      updated_at: now,
    })
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  if (cr.submitted_by && cr.submitted_by !== auth.user.id) {
    await createServerNotification({
      userId: cr.submitted_by,
      type: 'change_request_updated',
      title: 'Change Request Updated',
      description: `"${cr.title}" is now marked ${status.replace('_', ' ')}.`,
      href:
        auth.role === 'developer'
          ? `/client/projects/${cr.project_id}`
          : `/developer/projects/${cr.project_id}`,
      projectId: cr.project_id,
    });
  }

  return NextResponse.json({ ok: true, changeRequest: data }, { status: 200 });
}
