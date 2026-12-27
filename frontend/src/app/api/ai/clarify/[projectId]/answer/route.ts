import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { answerValue, browserMutation, json, ownedBrief, parseBody, questionId, revisionSchema, saveAnswers, workflowResponse } from '@/lib/brief-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { requireApiAuth } from '@/lib/supabase/api-auth';

export const runtime = 'nodejs';
const schema = z.object({ rev: revisionSchema, questionId, value: answerValue }).strict();

export async function POST(request: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  return workflowResponse(async () => {
    browserMutation(request);
    const auth = await requireApiAuth(['client']);
    if (!auth.ok) return auth.response;
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
    if (limited) return limited;
    const { rev, questionId, value } = await parseBody(request, schema);
    const row = await ownedBrief(auth.user.id, (await context.params).projectId);
    const updated = await saveAnswers(row, rev, { [questionId]: value });
    return json({ ok: true, persistedTo: 'supabase', questionId, value, rev: updated.rev });
  });
}
