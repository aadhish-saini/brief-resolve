import { NextResponse, type NextRequest } from 'next/server';
import { sendUserNotificationEmail } from '@/lib/email/notifications';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { uuidSchema } from '@/lib/validation/api-schemas';
import {
  createServerNotification,
  isSchemaMissingError,
  requireApiAuth,
} from '@/lib/supabase/api-auth';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  draft: ['submitted'],
  submitted: ['under_review', 'approved', 'rejected'],
  under_review: ['approved', 'rejected'],
  approved: ['completed'],
  rejected: [],
  completed: [],
};

/**
 * GET /api/change-requests?projectId=...
 * POST /api/change-requests — Creates a change request on an authorized project.
 * PATCH /api/change-requests — Updates status & developer response, notifying the counterpart.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const projectId = new URL(request.url).searchParams.get('projectId');
  if (projectId && !uuidSchema.safeParse(projectId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid project ID.' }, { status: 400 });
  }
  let query = auth.supabase
    .from('change_requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (projectId) {
    const { data: proj } = await auth.supabase
      .from('projects')
      .select('id, client_id, assigned_developer_id')
      .eq('id', projectId)
      .maybeSingle();
    if (!proj || (proj.client_id !== auth.user.id && proj.assigned_developer_id !== auth.user.id)) {
      return NextResponse.json({ ok: false, error: 'Project not authorized.' }, { status: 403 });
    }
    query = query.eq('project_id', projectId);
  }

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

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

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
  if (!uuidSchema.safeParse(projectId).success || !title || !description) {
    return NextResponse.json(
      { ok: false, error: 'A valid project ID, title, and description are required.' },
      { status: 400 }
    );
  }

  const { data: proj } = await auth.supabase
    .from('projects')
    .select('id, name, client_id, assigned_developer_id')
    .eq('id', projectId)
    .maybeSingle();

  if (!proj || (proj.client_id !== auth.user.id && proj.assigned_developer_id !== auth.user.id)) {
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
    const href =
      auth.role === 'client'
        ? `/developer/projects/${projectId}`
        : `/client/projects/${projectId}`;
    await createServerNotification({
      userId: recipientId,
      type: 'change_request',
      title: 'New Change Request',
      description: `"${title}" was submitted on "${proj.name}".`,
      href,
      projectId,
    });
    void sendUserNotificationEmail({
      userId: recipientId,
      subject: `New change request on ${proj.name}: ${title}`,
      heading: 'A new change request was submitted',
      message: `"${title}" was submitted on "${proj.name}". Review the proposed scope update in your workspace.`,
      href,
      ctaLabel: 'Review change request',
    });
  }

  return NextResponse.json({ ok: true, changeRequest: item }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  let body: { id?: unknown; status?: unknown; response?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id : '';
  const status = typeof body.status === 'string' ? body.status : '';
  if (
    !uuidSchema.safeParse(id).success ||
    !['under_review', 'approved', 'rejected', 'completed'].includes(status)
  ) {
    return NextResponse.json({ ok: false, error: 'Invalid change request update.' }, { status: 400 });
  }

  const { data: cr } = await auth.supabase
    .from('change_requests')
    .select('id, project_id, title, status, submitted_by')
    .eq('id', id)
    .maybeSingle();

  if (!cr) {
    return NextResponse.json({ ok: false, error: 'Change request not found.' }, { status: 404 });
  }

  const { data: proj } = await auth.supabase
    .from('projects')
    .select('id, name, client_id, assigned_developer_id')
    .eq('id', cr.project_id)
    .maybeSingle();

  if (!proj || (proj.client_id !== auth.user.id && proj.assigned_developer_id !== auth.user.id)) {
    return NextResponse.json({ ok: false, error: 'Project not authorized.' }, { status: 403 });
  }

  if (cr.status !== status) {
    const allowed = ALLOWED_TRANSITIONS[cr.status] || [];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        { ok: false, error: `Cannot change status from ${cr.status} to ${status}.` },
        { status: 409 }
      );
    }
  }

  if (['approved', 'rejected'].includes(status) && cr.submitted_by === auth.user.id) {
    return NextResponse.json(
      { ok: false, error: 'You cannot approve or reject your own change request.' },
      { status: 403 }
    );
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
    const label = status.replace('_', ' ');
    const href =
      auth.role === 'developer'
        ? `/client/projects/${cr.project_id}`
        : `/developer/projects/${cr.project_id}`;
    await createServerNotification({
      userId: cr.submitted_by,
      type: 'change_request_updated',
      title: 'Change Request Updated',
      description: `"${cr.title}" is now marked ${label}.`,
      href,
      projectId: cr.project_id,
    });
    void sendUserNotificationEmail({
      userId: cr.submitted_by,
      subject: `Change request ${label}: ${cr.title}`,
      heading: 'A change request was updated',
      message: `"${cr.title}" on "${proj.name}" is now marked ${label}.`,
      href,
      ctaLabel: 'View change request',
    });
  }

  return NextResponse.json({ ok: true, changeRequest: data }, { status: 200 });
}
