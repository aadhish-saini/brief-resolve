import { NextResponse, type NextRequest } from 'next/server';
import { sendUserNotificationEmail } from '@/lib/email/notifications';
import { uuidSchema } from '@/lib/validation/api-schemas';
import {
  createServerNotification,
  isSchemaMissingError,
  requireApiAuth,
} from '@/lib/supabase/api-auth';

/**
 * GET /api/deliverables?projectId=...
 * POST /api/deliverables — Developer creates/submits a deliverable for an assigned project.
 * PATCH /api/deliverables — Developer submits work OR Client approves / requests revisions.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const projectId = new URL(request.url).searchParams.get('projectId');
  if (projectId && !uuidSchema.safeParse(projectId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid project ID.' }, { status: 400 });
  }
  let query = auth.supabase
    .from('deliverables')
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
      return NextResponse.json({ ok: true, schemaReady: false, deliverables: [] }, { status: 200 });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, schemaReady: true, deliverables: data ?? [] }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['developer']);
  if (!auth.ok) return auth.response;

  let body: {
    projectId?: unknown;
    title?: unknown;
    description?: unknown;
    fileId?: unknown;
    fileName?: unknown;
    dueDate?: unknown;
    submitNow?: unknown;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const fileId = typeof body.fileId === 'string' && body.fileId.trim() ? body.fileId.trim() : null;
  if (!uuidSchema.safeParse(projectId).success || !title) {
    return NextResponse.json(
      { ok: false, error: 'A valid project ID and deliverable title are required.' },
      { status: 400 }
    );
  }
  if (fileId && !uuidSchema.safeParse(fileId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid file ID.' }, { status: 400 });
  }

  const { data: proj } = await auth.supabase
    .from('projects')
    .select('id, name, client_id, assigned_developer_id')
    .eq('id', projectId)
    .maybeSingle();

  if (!proj || proj.assigned_developer_id !== auth.user.id) {
    return NextResponse.json(
      { ok: false, error: 'You are not assigned to this project.' },
      { status: 403 }
    );
  }

  const submitNow = Boolean(body.submitNow);
  const now = new Date().toISOString();

  const { data: deliverable, error } = await auth.supabase
    .from('deliverables')
    .insert({
      project_id: projectId,
      developer_id: auth.user.id,
      title,
      description: typeof body.description === 'string' ? body.description.trim() : '',
      file_id: fileId,
      file_name: typeof body.fileName === 'string' ? body.fileName : null,
      due_date: typeof body.dueDate === 'string' && body.dueDate ? body.dueDate : null,
      submission_status: submitNow ? 'submitted' : 'in_progress',
      review_status: submitNow ? 'in_review' : 'awaiting_submission',
      submitted_at: submitNow ? now : null,
    })
    .select()
    .single();

  if (error || !deliverable) {
    return NextResponse.json(
      { ok: false, error: error?.message || 'Unable to create deliverable.' },
      { status: 500 }
    );
  }

  if (submitNow && proj.client_id) {
    const href = `/client/projects/${projectId}`;
    await createServerNotification({
      userId: proj.client_id,
      type: 'deliverable_submitted',
      title: 'Deliverable Submitted',
      description: `"${title}" is ready for your review on "${proj.name}".`,
      href,
      projectId,
    });
    void sendUserNotificationEmail({
      userId: proj.client_id,
      subject: `Deliverable submitted: ${title}`,
      heading: 'A deliverable is ready for review',
      message: `"${title}" was submitted on "${proj.name}". Review and approve it or request changes in your workspace.`,
      href,
      ctaLabel: 'Review deliverable',
    });
  }

  return NextResponse.json({ ok: true, deliverable }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  let body: {
    id?: unknown;
    action?: unknown; // 'submit' | 'approve' | 'request_changes'
    feedback?: unknown;
    fileId?: unknown;
    fileName?: unknown;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id : '';
  const action = typeof body.action === 'string' ? body.action : '';
  if (!uuidSchema.safeParse(id).success || !['submit', 'approve', 'request_changes'].includes(action)) {
    return NextResponse.json({ ok: false, error: 'Invalid deliverable update.' }, { status: 400 });
  }

  const { data: deliv } = await auth.supabase
    .from('deliverables')
    .select('id, project_id, developer_id, title')
    .eq('id', id)
    .maybeSingle();

  if (!deliv) {
    return NextResponse.json({ ok: false, error: 'Deliverable not found.' }, { status: 404 });
  }

  const { data: proj } = await auth.supabase
    .from('projects')
    .select('id, name, client_id, assigned_developer_id')
    .eq('id', deliv.project_id)
    .maybeSingle();

  if (!proj) {
    return NextResponse.json({ ok: false, error: 'Project not authorized.' }, { status: 403 });
  }

  const now = new Date().toISOString();

  if (action === 'submit') {
    if (auth.role !== 'developer' || deliv.developer_id !== auth.user.id) {
      return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
    }
    const { data, error } = await auth.supabase
      .from('deliverables')
      .update({
        submission_status: 'submitted',
        review_status: 'in_review',
        file_id: typeof body.fileId === 'string' ? body.fileId : undefined,
        file_name: typeof body.fileName === 'string' ? body.fileName : undefined,
        submitted_at: now,
        updated_at: now,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    if (proj.client_id) {
      const href = `/client/projects/${proj.id}`;
      await createServerNotification({
        userId: proj.client_id,
        type: 'deliverable_submitted',
        title: 'Deliverable Submitted',
        description: `"${deliv.title}" was submitted on "${proj.name}".`,
        href,
        projectId: proj.id,
      });
      void sendUserNotificationEmail({
        userId: proj.client_id,
        subject: `Deliverable submitted: ${deliv.title}`,
        heading: 'A deliverable is ready for review',
        message: `"${deliv.title}" was submitted on "${proj.name}".`,
        href,
        ctaLabel: 'Review deliverable',
      });
    }
    return NextResponse.json({ ok: true, deliverable: data }, { status: 200 });
  }

  // Client approve / request_changes
  if (auth.role !== 'client' || proj.client_id !== auth.user.id) {
    return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
  }

  const reviewStatus = action === 'approve' ? 'approved' : 'changes_requested';
  const { data, error } = await auth.supabase
    .from('deliverables')
    .update({
      review_status: reviewStatus,
      client_feedback: typeof body.feedback === 'string' ? body.feedback.trim() : null,
      reviewed_at: now,
      updated_at: now,
    })
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  if (proj.assigned_developer_id) {
    const label = reviewStatus.replace('_', ' ');
    const href = `/developer/projects/${proj.id}`;
    await createServerNotification({
      userId: proj.assigned_developer_id,
      type: 'deliverable_reviewed',
      title: action === 'approve' ? 'Deliverable Approved' : 'Revision Requested',
      description: `"${deliv.title}" on "${proj.name}" was marked ${label}.`,
      href,
      projectId: proj.id,
    });
    void sendUserNotificationEmail({
      userId: proj.assigned_developer_id,
      subject: `${action === 'approve' ? 'Deliverable approved' : 'Revision requested'}: ${deliv.title}`,
      heading: action === 'approve' ? 'Deliverable approved' : 'Revisions requested on deliverable',
      message: `"${deliv.title}" on "${proj.name}" was marked ${label}.`,
      href,
      ctaLabel: 'Open deliverables',
    });
  }

  return NextResponse.json({ ok: true, deliverable: data }, { status: 200 });
}
