import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeProject } from '../src/lib/analysis.mjs';
import { finalizeBrief, reconcileScope, updateAnswers } from '../src/lib/brief-workflow.mjs';

const source = 'Build a website for our bakery. Customers can browse cakes. Customers will order on WhatsApp. Customers can pick up orders at the shop. We might add online payments.';
const revised = source.replace('Customers will order on WhatsApp.', 'Customers must pay online.').replace(' We might add online payments.', '');

async function bakery() {
  const analysis = await analyzeProject(source, 'standard', 'test-client');
  const answers = Object.fromEntries(analysis.questions.map(item => [item.id, /pay online at launch/i.test(item.prompt) ? 'no' : 'yes']));
  return { title: 'Bakery website', source, analysis, answers };
}

test('the same saved bakery intake finalizes with either checkout outcome and exact source evidence', async () => {
  const brief = await bakery();
  const payment = brief.analysis.questions.find(item => /pay online at launch/i.test(item.prompt));
  assert.ok(payment);
  const no = finalizeBrief(brief);
  const yes = finalizeBrief(brief, updateAnswers(brief, { [payment.id]: 'yes' }));
  assert.match(no.decisions.find(decision => decision.prompt === payment.prompt).scope, /outside the first release/i);
  assert.match(yes.decisions.find(decision => decision.prompt === payment.prompt).scope, /include online checkout/i);
  assert.ok(yes.confirmed.every(item => source.includes(item.evidence)));
  assert.ok(!yes.confirmed.some(item => /might/.test(item.evidence)));
});

test('the bakery scope change links the two exact quotes and reopens checkout while keeping unrelated decisions', async () => {
  const brief = await bakery();
  const next = await analyzeProject(revised, 'standard', 'test-client');
  const tracked = reconcileScope(brief, next);
  assert.deepEqual(tracked.diff.changes, [
    { kind: 'contradicted', before: 'Customers will order on WhatsApp.', after: 'Customers must pay online.' },
  ]);
  const category = tracked.analysis.questions.find(question => /filter products by category/.test(question.prompt));
  const unavailable = tracked.analysis.questions.find(question => /which products are unavailable/.test(question.prompt));
  const checkout = tracked.analysis.questions.find(question => /payment inside the website checkout/.test(question.prompt));
  assert.equal(tracked.answers[category.id], 'yes');
  assert.equal(tracked.answers[unavailable.id], 'yes');
  assert.equal(tracked.answers[checkout.id], undefined);
  assert.ok(!tracked.diff.reopened.some(item => /which products are unavailable/.test(item.question)));
  assert.ok(tracked.diff.reopened.some(item => /pay online at launch/.test(item.question) && item.previousAnswer === 'no' && item.nextQuestion === checkout.prompt));
  assert.ok(!tracked.analysis.questions.some(question => /whatsapp order message/.test(question.prompt)));
  assert.ok(tracked.analysis.requirements.some(item => item.evidence === 'Customers must pay online.'));
});

test('scope reconciliation separates additions and removals from unrelated retained answers', async () => {
  const brief = await bakery();
  const amended = source.replace('Customers can pick up orders at the shop.', 'Managers can export completed orders as CSV.');
  const next = await analyzeProject(amended, 'standard', 'test-client');
  const result = reconcileScope(brief, next);
  assert.ok(result.diff.changes.some(item => item.before === 'Customers can pick up orders at the shop.'));
  assert.ok(result.diff.changes.some(item => item.after === 'Managers can export completed orders as CSV.'));
  const price = result.analysis.questions.find(question => /edit product prices/.test(question.prompt));
  assert.equal(result.answers[price.id], 'yes');
});

test('unknown answer IDs and incomplete finalization cannot produce a report', async () => {
  const brief = await bakery();
  assert.throws(() => updateAnswers(brief, { q999: 'yes' }), { status: 422 });
  assert.throws(() => finalizeBrief(brief, {}), { status: 422 });
  assert.ok(Object.keys(brief.answers).length > 0);
});
