import type { NextRequest } from 'next/server';
import { json, ownedBrief, workflowResponse, workspaceBriefs } from '@/lib/brief-service';
import { requireApiAuth } from '@/lib/supabase/api-auth';

export const runtime = 'nodejs';

export async function GET(_request: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  return workflowResponse(async () => {
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const row = await ownedBrief(auth.user.id, (await context.params).projectId);
    const [project] = await workspaceBriefs([row]);
    return json({ ok: true, schemaReady: true, persistedTo: 'supabase', ownerId: row.owner_id, project });
  });
}
