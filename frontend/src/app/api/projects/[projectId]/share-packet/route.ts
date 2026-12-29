import { NextResponse, type NextRequest } from 'next/server';
import { sendUserNotificationEmail } from '@/lib/email/notifications';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { createServerNotification, requireApiAuth } from '@/lib/supabase/api-auth';
import { uuidSchema } from '@/lib/validation/api-schemas';

export const runtime = 'nodejs';

/**
 * POST /api/projects/[projectId]/share-packet
 * Shares a project's finalized packet with its assigned developer.
 * Rejects unassigned projects and unauthorized callers.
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
  if (!uuidSchema.safeParse(projectId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid project ID.' }, { status: 400 });
  }

  const { data: project, error: projectErr } = await auth.supabase
    .from('projects')
    .select('id, name, client_id, assigned_developer_id')
    .eq('id', projectId)
    .maybeSingle();

  if (projectErr) {
    return NextResponse.json({ ok: false, error: 'Could not load project.' }, { status: 500 });
  }
  if (!project || project.client_id !== auth.user.id) {
    return NextResponse.json({ ok: false, error: 'Project not authorized.' }, { status: 403 });
  }
  if (!project.assigned_developer_id) {
    return NextResponse.json(
      { ok: false, error: 'Assign a developer to this project before sharing the packet.' },
      { status: 409 }
    );
  }

  const { data: packet, error: packetErr } = await auth.supabase
    .from('project_packets')
    .select('id, packet_code, status, shared_with_developer, current_version')
    .eq('project_id', projectId)
    .maybeSingle();

  if (packetErr || !packet) {
    return NextResponse.json({ ok: false, error: 'Project packet not found.' }, { status: 404 });
  }

  const nextStatus =
    packet.status === 'verified' || packet.status === 'shared_with_developer'
      ? 'shared_with_developer'
      : packet.status;

  if (packet.status !== 'verified' && packet.status !== 'shared_with_developer') {
    return NextResponse.json(
      { ok: false, error: 'Finalize and verify the project packet before sharing it.' },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const { error: updateErr } = await auth.supabase
    .from('project_packets')
    .update({
      shared_with_developer: true,
      status: nextStatus,
      updated_at: now,
    })
    .eq('id', packet.id);

  if (updateErr) {
    return NextResponse.json({ ok: false, error: updateErr.message || 'Could not share packet.' }, { status: 500 });
  }

  // Record audit trail event using server-only admin client (project_activities is server-written)
  if (isSupabaseAdminConfigured()) {
    try {
      const admin = createSupabaseAdminClient();
      await admin.from('project_activities').insert({
        project_id: projectId,
        actor_id: auth.user.id,
        activity_type: 'packet_shared',
        description: `Shared packet ${packet.packet_code} (v${packet.current_version}) with the assigned developer.`,
      });
    } catch {
      // Non-fatal; never break packet sharing if activity logging fails
    }
  }

  const href = `/developer/projects/${projectId}`;
  await createServerNotification({
    userId: project.assigned_developer_id,
    type: 'packet_shared',
    title: 'Project Packet Shared',
    description: `${packet.packet_code} (v${packet.current_version}) for "${project.name}" was shared with you.`,
    href,
    projectId,
  });

  void sendUserNotificationEmail({
    userId: project.assigned_developer_id,
    subject: `Project packet shared: ${project.name}`,
    heading: 'A finalized project packet was shared with you',
    message: `Packet ${packet.packet_code} (v${packet.current_version}) for "${project.name}" is ready for your review.`,
    href,
    ctaLabel: 'Open project packet',
  });

  return NextResponse.json(
    {
      ok: true,
      packet: {
        id: packet.id,
        packetCode: packet.packet_code,
        status: 'Shared with Developer',
        sharedWithDeveloper: true,
        updatedAt: now,
      },
    },
    { status: 200 }
  );
}
