import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyzeProject } from '../src/lib/analysis.mjs';
import { reconcileScope } from '../src/lib/brief-workflow.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function withGeminiKey(t) {
  const names = ['AI_PROVIDER', 'GEMINI_API_KEY', 'GEMINI_MODEL'];
  const prev = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  t.after(() => {
    for (const n of names) {
      if (prev[n] === undefined) delete process.env[n];
      else process.env[n] = prev[n];
    }
  });
  process.env.AI_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'AIzaTestFakeKeyDoNotLog123456789';
  delete process.env.GEMINI_MODEL;
}

test('Gemini distinguishes upstream 400, 401, 403, 404, 429, 500, and 503 with redacted metadata', async (t) => {
  withGeminiKey(t);
  const cases = [
    [400, 502, /request format/i],
    [401, 503, /authenticate/i],
    [403, 503, /denied access/i],
    [404, 503, /model .* unavailable/i],
    [429, 429, /usage limit/i],
    [500, 503, /temporarily unavailable/i],
    [503, 503, /temporarily unavailable/i],
  ];

  for (const [upstreamStatus, expectedStatus, pattern] of cases) {
    await assert.rejects(
      analyzeProject('Build a bakery website.', 'ai', `err-${upstreamStatus}`, async () =>
        new Response(
          JSON.stringify({
            error: {
              status: `ERR_${upstreamStatus}`,
              message: `Upstream failed with AIzaSecretLeakyKey999999 and test@example.com`,
            },
          }),
          { status: upstreamStatus, headers: { 'Content-Type': 'application/json', 'retry-after': '12' } }
        )
      ),
      (err) => {
        assert.equal(err.status, expectedStatus, `status for upstream ${upstreamStatus}`);
        assert.match(err.message, pattern);
        assert.equal(err.meta?.upstreamStatus, upstreamStatus);
        assert.equal(err.meta?.provider, 'gemini');
        assert.ok(!String(err.meta?.upstreamDetail || '').includes('AIzaSecretLeakyKey999999'));
        assert.ok(!String(err.meta?.upstreamDetail || '').includes('test@example.com'));
        return true;
      }
    );
  }
});

test('Gemini request schema strips additionalProperties and int64 safe-integer bounds', async (t) => {
  withGeminiKey(t);
  let capturedSchema = null;
  await assert.rejects(
    analyzeProject('Build a bakery website.', 'ai', 'schema-check', async (_url, init) => {
      const body = JSON.parse(init.body);
      capturedSchema = body.generationConfig.responseJsonSchema;
      return new Response(JSON.stringify({ error: { message: 'stop' } }), { status: 400 });
    })
  );
  const raw = JSON.stringify(capturedSchema);
  assert.ok(!raw.includes('additionalProperties'));
  assert.ok(!raw.includes('9007199254740991'));
});

test('Gemini handles incomplete finishReason and malformed JSON with diagnostic meta', async (t) => {
  withGeminiKey(t);
  await assert.rejects(
    analyzeProject('Build a bakery website.', 'ai', 'incomplete-check', async () =>
      Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{}' }] } }] })
    ),
    (err) => err.status === 502 && err.meta?.finishReason === 'MAX_TOKENS'
  );
  await assert.rejects(
    analyzeProject('Build a bakery website.', 'ai', 'bad-json-check', async () =>
      Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{bad' }] } }] })
    ),
    (err) => err.status === 502 && err.meta?.validationIssue === 'invalid_json'
  );
});

test('standard parser filters polite filler like "Please confirm." from requirements', async () => {
  const source =
    'We need a website for our bakery where customers can browse cakes. Customers can pick up orders at our shop. Please confirm. Thanks.';
  const analysis = await analyzeProject(source, 'standard', 'filler-test');
  assert.ok(!analysis.requirements.some((r) => /please confirm|thanks/i.test(r.evidence)));
  assert.equal(analysis.requirements.length, 2);
});

test('confirmed requirement removal emits a separate removed diff entry', async () => {
  const source =
    'Build a website for our bakery where customers can browse cakes. Customers can pick up orders at our shop. Staff will manage product prices.';
  const revised =
    'Build a website for our bakery where customers can browse cakes. Staff will manage product prices.';
  const prev = await analyzeProject(source, 'standard', 'rm-test');
  const next = await analyzeProject(revised, 'standard', 'rm-test');
  const tracked = reconcileScope({ title: 'Bakery', source, analysis: prev, answers: {} }, next);
  assert.deepEqual(tracked.diff.changes, [
    { kind: 'removed', before: 'Customers can pick up orders at our shop.', after: null },
  ]);
});

test('Change Requests API unconditionally blocks self-approval and tab uses live API', () => {
  const route = readText('src/app/api/change-requests/route.ts');
  assert.match(route, /\['approved', 'rejected'\]\.includes\(status\) && cr\.submitted_by === auth\.user\.id/);
  assert.ok(!route.includes('proj.client_id !== proj.assigned_developer_id'));

  const tab = readText('src/components/client/workspace/ChangeRequestsTab.tsx');
  assert.match(tab, /fetch\(`\/api\/change-requests\?projectId=/);
  assert.match(tab, /fetch\('\/api\/change-requests',\s*\{\s*method:\s*'POST'/);
  assert.match(tab, /fetch\('\/api\/change-requests',\s*\{\s*method:\s*'PATCH'/);
  assert.match(tab, /isOwnRequest/);
});

test('Project Packets export separates Excluded or Deferred from Unresolved Questions and share rejects unassigned', () => {
  const mapper = readText('src/lib/ai-project-mapper.ts');
  assert.match(mapper, /constraints:\s*excluded/);
  assert.match(mapper, /unresolvedQuestions:\s*report \? \[\] : openQuestions/);
  assert.match(mapper, /## 8\. Excluded or Deferred/);
  assert.match(mapper, /## 9\. Unresolved Questions/);
  assert.match(mapper, /ai_clarification_started:\s*'Clarification Started'/);

  const shareRoute = readText('src/app/api/projects/[projectId]/share-packet/route.ts');
  assert.match(shareRoute, /if \(!project\.assigned_developer_id\)/);
  assert.match(shareRoute, /status:\s*409/);

  const packetsPage = readText('src/app/client/packets/page.tsx');
  assert.match(packetsPage, /No saved versions yet/);
  assert.match(packetsPage, /aria-label="Close version history"/);
  assert.match(packetsPage, /share-packet/);
});

test('Settings persists profile and notification preferences via /api/profile/settings without raw profiles.role', () => {
  const api = readText('src/app/api/profile/settings/route.ts');
  assert.match(api, /export async function GET/);
  assert.match(api, /export async function PUT/);
  assert.match(api, /\.from\('profiles'\)\s*\.update\(patch\)/);
  assert.match(api, /notification_preferences/);

  const page = readText('src/app/client/settings/page.tsx');
  assert.match(page, /\/api\/profile\/settings/);
  assert.ok(!page.includes('profiles.role'));
  assert.match(page, /activeTab === 'account'/);
  assert.match(page, /activeTab === 'notifications'/);
});

test('Minor UI, copy, a11y, Postman, and Scope Tracker polish checks pass', () => {
  const shell = readText('src/components/client/ClientDashboardShell.tsx');
  assert.ok(!shell.includes("developerInitials: 'RD'"));
  assert.ok(!shell.includes("developerInitials: 'EM'"));
  assert.ok(!shell.includes('No message notifications yet.'));
  assert.match(shell, /htmlFor="filter-skills"/);

  const scope = readText('src/components/client/workspace/ScopeRevisionPanel.tsx');
  assert.match(scope, /changeCount === 1 \? 'change' : 'changes'/);
  assert.match(scope, /data\.revisions\.length - index/);

  const footer = readText('src/components/landing/Footer.tsx');
  assert.ok(!footer.includes('hello@briefresolve.com'));

  const postman = JSON.parse(readText('public/briefresolve.postman_collection.json'));
  const baseUrlVar = postman.variable.find((v) => v.key === 'baseUrl');
  assert.equal(baseUrlVar?.value, 'https://aadhishsaini.cv');

  const marketplace = readText('src/components/client/DeveloperMarketplace.tsx');
  assert.match(marketplace, /skillMap/);

  const devProfile = readText('src/app/client/developers/[developerId]/page.tsx');
  assert.match(devProfile, /aria-label="Close invitation modal"/);
  assert.match(devProfile, /aria-label="Close project preview"/);
});
