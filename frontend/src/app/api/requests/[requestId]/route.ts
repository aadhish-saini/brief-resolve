import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { createServerNotification, requireApiAuth } from '@/lib/supabase/api-auth';
import { uuidSchema } from '@/lib/validation/api-schemas';

/**
 * PATCH /api/requests/[requestId]
 * - Developer: accepts or declines a pending request.
 *   Accepting establishes the collaboration:
 *     1. Sets `projects.assigned_developer_id` & `projects.status = 'active'`
 *     2. Inserts `developer_assignments` row
 *     3. Creates or reuses the project-specific `conversation`
 *     4. Notifies the client
 * - Client: cancels their own pending request.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { requestId } = await context.params;
  if (!uuidSchema.safeParse(requestId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid request ID.' }, { status: 400 });
  }
  let body: { action?: unknown } = {};
  try {
    body = (await request.json()) as { action?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const action = typeof body.action === 'string' ? body.action : '';
  if (!['accept', 'decline', 'cancel'].includes(action)) {
    return NextResponse.json({ ok: false, error: 'Invalid action.' }, { status: 400 });
  }

  try {
    const { data: inv, error: invErr } = await auth.supabase
      .from('project_invitations')
      .select('id, project_id, client_id, developer_id, status')
      .eq('id', requestId)
      .maybeSingle();

    if (invErr || !inv) {
      return NextResponse.json({ ok: false, error: 'Request not found.' }, { status: 404 });
    }

    if (inv.status !== 'pending') {
      return NextResponse.json(
        { ok: false, error: `This request has already been ${inv.status}.` },
        { status: 409 }
      );
    }

    const db = isSupabaseAdminConfigured() ? createSupabaseAdminClient() : auth.supabase;

    if (action === 'cancel') {
      if (auth.role !== 'client' || inv.client_id !== auth.user.id) {
        return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
      }
      await db
        .from('project_invitations')
        .update({ status: 'cancelled', responded_at: new Date().toISOString() })
        .eq('id', requestId);

      await db
        .from('projects')
        .update({ status: 'open_for_selection', updated_at: new Date().toISOString() })
        .eq('id', inv.project_id);

      return NextResponse.json({ ok: true, status: 'cancelled' }, { status: 200 });
    }

    // Developer accept/decline
    if (auth.role !== 'developer' || inv.developer_id !== auth.user.id) {
      return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
    }

    const nextStatus = action === 'accept' ? 'accepted' : 'declined';
    await db
      .from('project_invitations')
      .update({ status: nextStatus, responded_at: new Date().toISOString() })
      .eq('id', requestId);

    const { data: project } = await db
      .from('projects')
      .select('id, name')
      .eq('id', inv.project_id)
      .maybeSingle();

    let conversationId: string | null = null;

    if (action === 'accept') {
      await db
        .from('projects')
        .update({
          assigned_developer_id: auth.user.id,
          status: 'active',
          updated_at: new Date().toISOString(),
        })
        .eq('id', inv.project_id);

      await db.from('developer_assignments').upsert(
        {
          project_id: inv.project_id,
          developer_id: auth.user.id,
          assigned_by: inv.client_id,
          status: 'active',
        },
        { onConflict: 'project_id,developer_id' }
      );

      // Ensure exactly one project conversation exists
      if (inv.client_id) {
        const { data: existingConv } = await db
          .from('conversations')
          .select('id')
          .eq('project_id', inv.project_id)
          .eq('client_id', inv.client_id)
          .eq('developer_id', auth.user.id)
          .maybeSingle();

        if (existingConv) {
          conversationId = existingConv.id;
        } else {
          const { data: createdConv } = await db
            .from('conversations')
            .insert({
              project_id: inv.project_id,
              client_id: inv.client_id,
              developer_id: auth.user.id,
            })
            .select('id')
            .single();
          conversationId = createdConv?.id ?? null;
        }

        await createServerNotification({
          userId: inv.client_id,
          type: 'request_accepted',
          title: 'Project Request Accepted',
          description: `Your developer accepted "${project?.name || 'your project'}". Workspace is now active.`,
          href: `/client/projects/${inv.project_id}`,
          projectId: inv.project_id,
          conversationId,
        });
      }
    } else if (inv.client_id) {
      await db
        .from('projects')
        .update({ status: 'open_for_selection', updated_at: new Date().toISOString() })
        .eq('id', inv.project_id);

      await createServerNotification({
        userId: inv.client_id,
        type: 'request_declined',
        title: 'Project Request Declined',
        description: `A developer declined your invitation for "${project?.name || 'your project'}".`,
        href: '/client/dashboard',
        projectId: inv.project_id,
      });
    }

    return NextResponse.json(
      { ok: true, status: nextStatus, projectId: inv.project_id, conversationId },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to update request.' },
      { status: 500 }
    );
  }
}
