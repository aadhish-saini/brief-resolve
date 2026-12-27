import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { issueBriefKey, listBriefKeys, revokeBriefKey } from '@/lib/brief-api-keys';
import { browserMutation, json, parseBody, workflowResponse } from '@/lib/brief-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { requireApiAuth } from '@/lib/supabase/api-auth';

export const runtime = 'nodejs';

export async function GET() {
  return workflowResponse(async () => {
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    return json({ ok: true, keys: await listBriefKeys(auth.user.id) });
  });
}

export async function POST(request: NextRequest) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.auth, auth.user.id);
    if (limited) return limited;
    const { label } = await parseBody(request, z.object({ label: z.string().trim().min(2).max(50) }).strict());
    return json({ ok: true, ...await issueBriefKey(auth.user.id, label) }, 201);
  });
}

export async function DELETE(request: NextRequest) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const { id } = await parseBody(request, z.object({ id: z.string().uuid() }).strict());
    await revokeBriefKey(auth.user.id, id);
    return json({ ok: true });
  });
}
