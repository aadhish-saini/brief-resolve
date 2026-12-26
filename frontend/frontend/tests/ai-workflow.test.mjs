import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aiConfigured, analyzeProject } from '../src/lib/analysis.mjs';
import { aiQuestionCount, makeReport, rankDevelopers } from '../src/lib/model.mjs';
import { bakeryRequest } from './fixtures.mjs';

function setProviders(t, provider, geminiKey = 'gemini-test-only') {
  const names = ['AI_PROVIDER', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'GROQ_API_KEY'];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  t.after(() => {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  });
  delete process.env.AI_PROVIDER;
  delete process.env.GEMINI_MODEL;
  if (provider) process.env.AI_PROVIDER = provider;
  if (geminiKey) process.env.GEMINI_API_KEY = geminiKey;
  else delete process.env.GEMINI_API_KEY;
  process.env.GROQ_API_KEY = 'groq-test-only';
}

const scopeQuestion = (key, prompt, skill = 'Frontend') => ({
  key,
  prompt,
  reason: 'This affects the first release.',
  yesScope: 'Include ' + key + '.',
  noScope: 'Defer ' + key + '.',
  acceptance: 'The selected behavior appears in the relevant workflow.',
  skill,
});

const draft = (questions, title = 'Mobile banking app') => ({
  title,
  requirements: [],
  questions,
  assumptions: [],
});
const geminiReply = (value) =>
  Response.json({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(value) }] } }],
  });

const mobileBankQuestions = [
  ['native application', 'Should the first release include a native mobile app?'],
  ['personal accounts', 'Should the app support personal bank accounts?'],
  ['business accounts', 'Should the app support business accounts?'],
  ['existing customers', 'Should existing customers be able to enroll using their existing account?'],
  ['account opening', 'Should new customers be able to apply for an account in the app?'],
  ['balance view', 'Should customers be able to see available balances?'],
  ['transaction history', 'Should customers be able to view recent transactions?'],
  ['transaction search', 'Should customers be able to search transactions by merchant name?'],
  ['statement download', 'Should customers be able to download a monthly statement?'],
  ['internal transfers', 'Should customers be able to transfer between accounts they own?'],
  ['external transfers', 'Should customers be able to send money to an external bank account?'],
  ['payees', 'Should customers be able to save a recipient for future transfers?'],
  ['bill payment', 'Should customers be able to pay bills through the app?'],
  ['scheduled payments', 'Should customers be able to schedule a future payment?'],
  ['low balance alerts', 'Should customers be able to enable a low-balance alert?'],
  ['transfer receipts', 'Should customers be able to view a receipt after a transfer?'],
  ['card controls', 'Should cardholders be able to freeze a card from the app?'],
  ['payment disputes', 'Should customers be able to report an unfamiliar transaction?'],
  ['accessibility', 'Should the app support large system text sizes?'],
  ['support messages', 'Should customers be able to send a support message in the app?'],
  ['device biometrics', 'Should customers be able to opt into biometric sign-in?'],
  ['branch finder', 'Should customers be able to locate nearby branches?'],
  ['atm finder', 'Should customers be able to locate nearby ATMs?'],
  ['card replacement', 'Should customers be able to request a replacement card?'],
  ['pending payments', 'Should the app distinguish pending payments from settled payments?'],
  ['push preferences', 'Should customers be able to choose which push notifications they receive?'],
  ['linked devices', 'Should customers be able to view their signed-in devices?'],
  ['language choice', 'Should customers be able to set their preferred app language?'],
  ['support hours', 'Should the app display support operating hours?'],
  ['account nicknames', 'Should customers be able to rename accounts in their own view?'],
].map(([key, prompt]) => scopeQuestion(key, prompt));

test('Gemini is default and expands short request with follow-up batch', async (t) => {
  setProviders(t);
  let calls = 0;
  const analysis = await analyzeProject('mobile bank apop', 'ai', 'short-req', async (url, init) => {
    calls++;
    assert.match(url, /generativelanguage\.googleapis\.com.*gemini-3\.5-flash-lite:generateContent/);
    assert.equal(init.headers['x-goog-api-key'], 'gemini-test-only');
    if (calls === 1) return geminiReply(draft(mobileBankQuestions.slice(0, 8)));
    return geminiReply({ questions: mobileBankQuestions.slice(6, 17) });
  });
  assert.equal(calls, 2);
  assert.equal(analysis.questions.length, 17);
  assert.equal(analysis.title, 'Mobile banking app');
});

test('standard mode runs without an API key and produces a full report', async (t) => {
  setProviders(t, undefined, '');
  assert.equal(aiConfigured(), false);
  const analysis = await analyzeProject(bakeryRequest, 'standard', 'std-user');
  assert.equal(analysis.mode, 'standard');
  assert.ok(analysis.questions.length >= 4);
  const answers = Object.fromEntries(analysis.questions.map((q) => [q.id, q.skill === 'Payments' ? 'no' : 'yes']));
  const report = makeReport({ title: analysis.title, source: bakeryRequest, analysis, answers });
  assert.equal(report.decisions.length, analysis.questions.length);
  assert.ok(report.coreSkills.includes('E-commerce'));
  assert.equal(rankDevelopers(report, [{ name: 'A', skills: ['Backend'] }, { name: 'B', skills: ['E-commerce'] }])[0].name, 'B');
});

test('missing Gemini key fails live AI honestly with HTTP 503', async (t) => {
  setProviders(t, undefined, '');
  await assert.rejects(
    analyzeProject('mobile bank apop', 'ai', 'no-key', () => assert.fail('Unexpected call')),
    { status: 503 }
  );
});

test('AI output caps at 30 unique questions', async (t) => {
  setProviders(t);
  const analysis = await analyzeProject('mobile bank apop', 'ai', 'cap-test', async () =>
    geminiReply(draft(mobileBankQuestions))
  );
  assert.equal(analysis.questions.length, aiQuestionCount.max);
});
