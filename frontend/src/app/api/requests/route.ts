import { z } from 'zod';
import { RequestError } from '@/lib/analysis.mjs';
import { briefAdmin, browserMutation, json, parseBody, projectIdSchema, readStore, workflowResponse } from '@/lib/brief-service';
import { sendUserNotificationEmail } from '@/lib/email/notifications';
import { NextResponse, type NextRequest } from 'next/server';
import {
  createServerNotification,
  getInitials,
  isSchemaMissingError,
  requireApiAuth,
} from '@/lib/supabase/api-auth';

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
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const input = await parseBody(request, z.object({ projectId: projectIdSchema, developerId: projectIdSchema,
      message: z.string().trim().max(500).default('') }).strict());
    const result = await readStore(briefAdmin().rpc('briefresolve_invite_for_kickoff', { p_actor: auth.user.id,
      p_project: input.projectId, p_developer: input.developerId, p_message: input.message })) as
        { invitation: Record<string, unknown>; created: boolean; name: string } | null;
    if (!result) throw new RequestError(503, 'Project storage did not confirm the invitation.');
    if (result.created) {
      await createServerNotification({ userId: input.developerId, type: 'project_request',
        title: 'New project request', description: `You received the brief for “${result.name}”.`,
        href: '/developer/requests', projectId: input.projectId });
      void sendUserNotificationEmail({
        userId: input.developerId,
        subject: `New project request: ${result.name}`,
        heading: 'You received a new project request',
        message: `A client invited you to review the brief for "${result.name}". Open your requests inbox to accept or decline.`,
        href: '/developer/requests',
        ctaLabel: 'Review project request',
      });
    }
    return json({ ok: true, request: result.invitation }, result.created ? 201 : 200);
  });
}
