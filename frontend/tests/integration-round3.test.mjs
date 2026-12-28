import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { analyzeProject } from '../src/lib/analysis.mjs';
import { finalizeBrief, reconcileScope, updateAnswers } from '../src/lib/brief-workflow.mjs';
import { getSupabasePublicConfig, isSupabaseAdminConfigured } from '../src/lib/supabase/env.ts';

test('API key format matches Bearer regex and hashes deterministically via SHA-256', () => {
  const token = `br_${randomBytes(32).toString('base64url')}`;
  assert.match(token, /^br_[A-Za-z0-9_-]{43}$/);
  const h1 = createHash('sha256').update(token).digest('hex');
  const h2 = createHash('sha256').update(token).digest('hex');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
  assert.notEqual(h1, token);
});

test('Scope tracker handles booking app edits, preserving unrelated answers and detecting negation contradiction', async () => {
  const source = 'Build a salon booking app. Customers can book appointments online. Customers do not pay a deposit. Staff can block unavailable dates.';
  const revised = 'Build a salon booking app. Customers can book appointments online. Customers must pay a deposit. Staff can block unavailable dates.';
  const analysis = await analyzeProject(source, 'standard', 'test-client');
  const answers = Object.fromEntries(analysis.questions.map(q => [q.id, 'yes']));
  const next = await analyzeProject(revised, 'standard', 'test-client');
  const tracked = reconcileScope({ title: 'Salon app', source, analysis, answers }, next);
  assert.ok(tracked.diff.changes.some(c => c.kind === 'contradicted' && /deposit/i.test(c.before || '') && /deposit/i.test(c.after || '')));
  assert.ok(tracked.diff.retained.length > 0, 'Unrelated answers should be retained');
});

test('Scope tracker handles SaaS dashboard addition and removal', async () => {
  const source = 'Build a team dashboard. Admins can invite members. Users can view weekly metrics.';
  const revised = 'Build a team dashboard. Admins can invite members. Managers can export reports as CSV.';
  const analysis = await analyzeProject(source, 'standard', 'test-client');
  const answers = Object.fromEntries(analysis.questions.map(q => [q.id, 'no']));
  const next = await analyzeProject(revised, 'standard', 'test-client');
  const tracked = reconcileScope({ title: 'SaaS', source, analysis, answers }, next);
  assert.ok(tracked.diff.changes.some(c => c.kind === 'removed' && /weekly metrics/i.test(c.before || '')));
  assert.ok(tracked.diff.changes.some(c => c.kind === 'added' && /csv/i.test(c.after || '')));
});

test('Scope tracker accepts mobile banking typo request without crashing and keeps finalize guard strict', async () => {
  const source = 'mobile bank apop with transfer limits';
  const analysis = await analyzeProject(source, 'standard', 'test-client');
  assert.ok(analysis.requirements.length >= 1);
  assert.ok(analysis.questions.length >= 1);
  assert.throws(() => finalizeBrief({ title: 'Banking', source, analysis, answers: {} }), { status: 422 });
  assert.throws(() => updateAnswers({ title: 'Banking', source, analysis, answers: {} }, { q999: 'yes' }), { status: 422 });
});

test('Standard analyzer switches launch payment question to hosted checkout question when online payment is required', async () => {
  const source = 'Build a bakery shop website. Customers can browse cakes. Customers must pay online.';
  const analysis = await analyzeProject(source, 'standard', 'test-client');
  assert.ok(analysis.questions.some(q => /payment inside the website checkout/i.test(q.prompt)));
  assert.ok(!analysis.questions.some(q => /pay online at launch/i.test(q.prompt)));
});

test('Kickoff Yes/No question validation regex accepts valid questions and rejects invalid ones', () => {
  const yesNoRegex = /^(?:am|are|can|could|did|do|does|has|have|is|may|must|shall|should|was|were|will|would)\b/i;
  const isValid = text => text.length >= 5 && text.length <= 350 && yesNoRegex.test(text) && text.endsWith('?');
  assert.equal(isValid('Should we allow same-day pickup?'), true);
  assert.equal(isValid('Can admins export CSV?'), true);
  assert.equal(isValid('Fix the pickup flow.'), false);
  assert.equal(isValid('What time is cutoff?'), false);
  assert.equal(isValid('Should we allow pickup'), false);
});

test('getSupabasePublicConfig() accepts NEXT_PUBLIC_SUPABASE_ANON_KEY fallback safely', () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example-project.supabase.co';
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon_public_test_value';
    assert.equal(getSupabasePublicConfig()?.publishableKey, 'anon_public_test_value');
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevPub === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;
    if (prevAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  }
});

test('isSupabaseAdminConfigured() rejects missing, placeholder, and publishable keys', () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevPubUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevSecret = process.env.SUPABASE_SECRET_KEY;
  const prevServiceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevPubKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    process.env.SUPABASE_URL = 'https://example-project.supabase.co';
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.equal(isSupabaseAdminConfigured(), false);

    process.env.SUPABASE_SECRET_KEY = 'YOUR_NEW_ROTATED_SECRET_KEY';
    assert.equal(isSupabaseAdminConfigured(), false);

    process.env.SUPABASE_SECRET_KEY = 'sb_publishable_not_a_secret';
    assert.equal(isSupabaseAdminConfigured(), false);

    process.env.SUPABASE_SECRET_KEY = 'sb_secret_unit_test_value_12345';
    assert.equal(isSupabaseAdminConfigured(), true);

    const legacyKey = role => `header.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.fixture`;
    process.env.SUPABASE_SECRET_KEY = legacyKey('anon');
    assert.equal(isSupabaseAdminConfigured(), false);
    delete process.env.SUPABASE_SECRET_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = legacyKey('service_role');
    assert.equal(isSupabaseAdminConfigured(), true);

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example-project.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_secret_wrong_slot';
    assert.equal(getSupabasePublicConfig(), null);
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = prevUrl;
    if (prevPubUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = prevPubUrl;
    if (prevSecret === undefined) delete process.env.SUPABASE_SECRET_KEY; else process.env.SUPABASE_SECRET_KEY = prevSecret;
    if (prevServiceRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = prevServiceRole;
    if (prevPubKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPubKey;
  }
});
