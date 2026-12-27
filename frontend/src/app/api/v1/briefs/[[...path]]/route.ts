import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { RequestError } from '@/lib/analysis.mjs';
import { authenticateBriefKey } from '@/lib/brief-api-keys';
import { apiBriefView, createBrief, json, ownedBrief, parseBody, revisionSchema, saveAnswers, submittedAnswers, workflowResponse } from '@/lib/brief-service';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';

type Context = { params: Promise<{ path?: string[] }> };
const batchSchema = z.object({ revision: revisionSchema, answers: submittedAnswers, finalize: z.boolean().default(false) }).strict();
const finalSchema = z.object({ revision: revisionSchema }).strict();

export async function GET(request: NextRequest, { params }: Context) {
  return workflowResponse(async () => {
    const path = (await params).path || [];
    if (path.length !== 1) throw new RequestError(404, 'Brief endpoint not found.');
    const owner = await authenticateBriefKey(request);
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.search, owner);
    if (limited) return limited;
    return json({ ok: true, brief: apiBriefView(await ownedBrief(owner, path[0])) });
  });
}

export async function POST(request: NextRequest, { params }: Context) {
  return workflowResponse(async () => {
    const path = (await params).path || [];
    const owner = await authenticateBriefKey(request);
    if (!path.length) {
      const { row, created } = await createBrief(request, owner, true);
      return json({ ok: true, brief: apiBriefView(row) }, created ? 201 : 200, { Location: `/api/v1/briefs/${row.project_id}` });
    }
    if (path.length !== 2 || !['answers', 'finalize'].includes(path[1])) throw new RequestError(404, 'Brief endpoint not found.');
    const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, owner);
    if (limited) return limited;
    const row = await ownedBrief(owner, path[0]);
    if (path[1] === 'finalize') {
      const { revision } = await parseBody(request, finalSchema);
      return json({ ok: true, brief: apiBriefView(await saveAnswers(row, revision, {}, true)) });
    }
    const { revision, answers, finalize } = await parseBody(request, batchSchema);
    return json({ ok: true, brief: apiBriefView(await saveAnswers(row, revision, answers, finalize)) });
  });
}
