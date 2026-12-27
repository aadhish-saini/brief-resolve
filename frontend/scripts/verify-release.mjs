import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const site = new URL(process.argv[2] || 'http://localhost:3002');
const key = process.env.BRIEFRESOLVE_QA_API_KEY;

async function probe(path, init = {}) {
  return fetch(new URL(path, site), {
    redirect: 'manual',
    signal: AbortSignal.timeout(20_000),
    ...init,
  });
}

function checkStatus(response, expected) {
  assert.equal(response.status, expected, `${new URL(response.url).pathname} should return ${expected}`);
}

const pages = ['/', '/terms', '/privacy', '/help', '/docs/api', '/briefresolve.openapi.json', '/briefresolve.postman_collection.json'];
await Promise.all(pages.map(async path => checkStatus(await probe(path), 200)));
const postman = await (await probe('/briefresolve.postman_collection.json')).json();
assert.ok(postman.item?.some(item => item.name === '4. Replay creation without a duplicate'), 'The live domain is serving an older Postman collection');
await Promise.all(['/client/projects', '/developer/dashboard'].map(async path => {
  const response = await probe(path);
  assert.ok([302, 303, 307, 308].includes(response.status), `${path} must redirect signed-out visitors`);
  assert.ok(response.headers.get('location'), `${path} must provide a redirect destination`);
}));
checkStatus(await probe('/api/v1/briefs', { method: 'POST' }), 401);
console.log('PASS public pages, signed-out workspaces, and brief API authorization');

const healthResponse = await probe('/api/health');
const { services } = await healthResponse.json();
console.log('Workspace readiness', services);
if (!healthResponse.ok || services?.workspace !== 'ready') {
  process.exitCode = 1;
} else if (process.env.BRIEFRESOLVE_EXPECT_AUTH) {
  assert.equal(services.auth, process.env.BRIEFRESOLVE_EXPECT_AUTH, 'Unexpected live authentication provider');
}

if (!key) {
  console.log('Authenticated API verification requires BRIEFRESOLVE_QA_API_KEY for a dedicated client account.');
} else if (healthResponse.ok && services?.workspace === 'ready') {
  const collection = JSON.parse(await readFile(new URL('../public/briefresolve.postman_collection.json', import.meta.url), 'utf8'));
  const fixture = JSON.parse(collection.variable.find(variable => variable.key === 'bakeryRequest').value);

  function request(path, body, idempotencyKey) {
    const headers = { Authorization: `Bearer ${key}` };
    if (body) headers['Content-Type'] = 'application/json';
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    return probe(path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
  }

  for (const onlinePayment of ['yes', 'no']) {
    const idempotencyKey = randomUUID();
    const intake = { ...fixture, title: `QA bakery checkout (${onlinePayment})` };
    const created = await request('/api/v1/briefs', intake, idempotencyKey);
    checkStatus(created, 201);
    const { brief } = await created.json();
    assert.ok(brief.confirmedRequirements.length > 0 && brief.confirmedRequirements.every(item => brief.source.includes(item.evidence)));
    assert.ok(brief.questions.some(item => /pay online at launch/i.test(item.prompt)));

    const replay = await request('/api/v1/briefs', intake, idempotencyKey);
    checkStatus(replay, 200);
    assert.equal((await replay.json()).brief.id, brief.id);
    checkStatus(await request('/api/v1/briefs', { ...intake, title: 'Conflicting retry' }, idempotencyKey), 409);

    const answersPath = `/api/v1/briefs/${brief.id}/answers`;
    checkStatus(await request(answersPath, { revision: brief.revision, answers: {}, finalize: true }), 422);
    const answers = Object.fromEntries(brief.questions.map(item => [
      item.id, /pay online at launch/i.test(item.prompt) ? onlinePayment : 'yes',
    ]));
    checkStatus(await request(answersPath, { revision: brief.revision, answers, finalize: true }), 200);
    const saved = await request(`/api/v1/briefs/${brief.id}`);
    checkStatus(saved, 200);
    const { brief: refreshed } = await saved.json();
    assert.equal(refreshed.status, 'finalized');
    const checkout = refreshed.report.decisions.find(item => /pay online at launch/i.test(item.prompt));
    assert.equal(checkout.answer, onlinePayment);
    assert.match(checkout.scope, onlinePayment === 'yes' ? /include online checkout/i : /outside the first release/i);
    console.log(`PASS checkout ${onlinePayment}, exact evidence, retained brief ID, conflict, validation, and saved final report`);
  }
}
