import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { RequestError } from '@/lib/analysis.mjs';
import { briefAdmin, browserMutation, json, parseBody, projectIdSchema, readStore, workflowResponse } from '@/lib/brief-service';
import { sendUserNotificationEmail } from '@/lib/email/notifications';
import { createServerNotification, requireApiAuth } from '@/lib/supabase/api-auth';

export const runtime = 'nodejs';

type Result = {
  invitation: { project_id: string; client_id: string | null; status: string };
  changed: boolean;
  name: string;
  conversationId: string | null;
};

export async function PATCH(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client', 'developer']);
    if (!auth.ok) return auth.response;
    const { action } = await parseBody(request, z.object({ action: z.enum(['accept', 'decline', 'cancel']) }).strict());
    if ((action === 'cancel') !== (auth.role === 'client')) throw new RequestError(403, 'This invitation action belongs to the other workspace.');
    const { requestId } = await context.params;
    if (!projectIdSchema.safeParse(requestId).success) throw new RequestError(400, 'Invalid invitation ID.');
    const result = await readStore(briefAdmin().rpc('briefresolve_reply_to_invite', { p_actor: auth.user.id, p_request: requestId, p_action: action })) as Result | null;
    if (!result) throw new RequestError(503, 'Project storage did not confirm the response.');
    if (result.changed && action !== 'cancel' && result.invitation.client_id) {
      const accepted = action === 'accept';
      const href = `/client/projects/${result.invitation.project_id}`;
      await createServerNotification({ userId: result.invitation.client_id,
        type: accepted ? 'request_accepted' : 'request_declined',
        title: accepted ? 'Project accepted' : 'Project declined',
        description: `A developer ${result.invitation.status} “${result.name}”.`,
        href, projectId: result.invitation.project_id, conversationId: result.conversationId });
      void sendUserNotificationEmail({
        userId: result.invitation.client_id,
        subject: accepted ? `Invitation accepted: ${result.name}` : `Invitation declined: ${result.name}`,
        heading: accepted ? 'Your project invitation was accepted' : 'Your project invitation was declined',
        message: `A developer ${result.invitation.status} your brief for "${result.name}".`,
        href,
        ctaLabel: accepted ? 'Open project workspace' : 'View project',
      });
    }
    return json({ ok: true, status: result.invitation.status, projectId: result.invitation.project_id, conversationId: result.conversationId });
  });
}
