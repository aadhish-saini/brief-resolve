import type { NextRequest } from 'next/server';
import { aiConfigured } from '@/lib/analysis.mjs';
import { browserMutation, createBrief, json, listOwnedBriefs, workflowResponse, workspaceBriefs } from '@/lib/brief-service';
import { requireApiAuth } from '@/lib/supabase/api-auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  return workflowResponse(async () => {
    const includeProjects = request.nextUrl.searchParams.get('projects') === '1';
    const auth = await requireApiAuth(includeProjects ? ['client'] : ['client', 'developer']);
    if (!auth.ok) return auth.response;
    const projects = includeProjects ? await workspaceBriefs(await listOwnedBriefs(auth.user.id)) : undefined;
    return json({ ok: true, aiAvailable: aiConfigured(), provider: process.env.AI_PROVIDER?.trim().toLowerCase() || 'gemini',
      ownerId: includeProjects ? auth.user.id : undefined, projects });
  });
}

export async function POST(request: NextRequest) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const { row, created } = await createBrief(request, auth.user.id);
    const [project] = await workspaceBriefs([row]);
    return json({ ok: true, persistedTo: 'supabase', schemaReady: true, ownerId: row.owner_id, project }, created ? 201 : 200);
  });
}
