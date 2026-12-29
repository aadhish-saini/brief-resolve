import { aiQuestionCount, makeReport } from './model.mjs';
import { RequestError } from './analysis.mjs';

const normalize = value => value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const topics = [
  ['order-flow', /\b(?:checkout|payments?|pay\b|whats\s?app|order(?:s|ing)?)\b/i],
  ['pickup', /\b(?:pick\s?up|collect(?:ion)?|cutoff|cut-off|same-day)\b/i],
  ['delivery', /\b(?:deliver(?:y|ies)|shipping)\b/i],
  ['catalog', /\b(?:catalog(?:ue)?|categor(?:y|ies)|inventory|product prices|availability|unavailable|out of stock|brows(?:e|ing) cakes)\b/i],
  ['access', /\b(?:log[ -]?in|sign[ -]?in|guest access|password|authentication)\b/i],
  ['booking', /\b(?:bookings?|appointments?|reservations?|slots?|reschedul\w*)\b/i],
  ['alerts', /\b(?:notifications?|confirmations?|reminders?|email)\b/i],
  ['exports', /\b(?:exports?|CSV|downloads?)\b/i],
];
const group = value => topics.find(([, pattern]) => pattern.test(value))?.[0] || '';
const groupQuestion = question => group(question.prompt) || group(`${question.yesScope} ${question.noScope}`);
const orderDecision = prompt => /\b(?:checkout|payments?|pay|deposits?)\b/i.test(prompt) ? 'payment'
  : /\bwhats\s?app\b/i.test(prompt) ? 'whatsapp' : '';
const answerSignature = question => [question.prompt, question.yesScope, question.noScope].map(normalize).join('|');
const words = value => new Set(normalize(value).split(' ').filter(word => word.length > 2));
const overlap = (left, right) => {
  const a = words(left);
  const b = words(right);
  return [...a].filter(word => b.has(word)).length / Math.max(1, new Set([...a, ...b]).size);
};
const contradictory = (before, after) => {
  const negative = /\b(?:no|not|never|without|exclude|cannot|don't)\b/i;
  const chat = /\bwhats\s?app\b/i;
  const payment = /\b(?:checkout|online payment|pay online)\b/i;
  return negative.test(before) !== negative.test(after) ||
    (chat.test(before) && !payment.test(before) && payment.test(after) && !chat.test(after)) ||
    (payment.test(before) && !chat.test(before) && chat.test(after) && !payment.test(after));
};

function scopeChanges(previous, next) {
  const unmatched = new Set(next);
  const remaining = previous.filter(item => {
    const same = [...unmatched].find(candidate => normalize(candidate.evidence) === normalize(item.evidence));
    if (same) unmatched.delete(same);
    return !same;
  });
  const changes = [];
  for (const item of remaining) {
    const before = item.evidence;
    const topic = group(before);
    const candidates = [...unmatched].map(candidate => ({ candidate, likeness: overlap(before, candidate.evidence) }));
    const related = candidates.filter(({ candidate }) => topic && topic === group(candidate.evidence));
    const match = candidates.sort((a, b) => b.likeness - a.likeness).find(item => item.likeness >= 0.55) ||
      (related.length === 1 && remaining.filter(candidate => group(candidate.evidence) === topic).length === 1 ? related[0] : null);
    if (!match) {
      changes.push({ kind: 'removed', before, after: null });
      continue;
    }
    const after = match.candidate.evidence;
    unmatched.delete(match.candidate);
    changes.push({ kind: contradictory(before, after) ? 'contradicted' : 'changed', before, after });
  }
  return [...changes, ...[...unmatched].map(item => ({ kind: 'added', before: null, after: item.evidence }))];
}

export function reconcileScope(previous, next) {
  const changes = scopeChanges(previous.analysis.requirements, next.requirements);
  const changedTopics = new Set(changes.flatMap(change => [change.before, change.after].filter(Boolean).map(group)).filter(Boolean));
  const available = new Map(next.questions.map(question => [answerSignature(question), question]));
  const retained = [];
  const reopened = [];
  const used = new Set();
  const planned = [];

  for (const question of previous.analysis.questions) {
    const value = previous.answers[question.id];
    if (!value) continue;
    const signature = answerSignature(question);
    const replacement = available.get(signature);
    const topic = groupQuestion(question);
    const changed = changedTopics.has(topic) || (!topic && changes.some(item => [item.before, item.after]
      .some(evidence => evidence && overlap(`${question.prompt} ${question.yesScope}`, evidence) >= 0.35)));
    if (changed) {
      const detail = orderDecision(question.prompt);
      const related = replacement || next.questions.filter(candidate => topic && groupQuestion(candidate) === topic &&
        (!detail || orderDecision(candidate.prompt) === detail))
        .sort((a, b) => overlap(question.prompt, b.prompt) - overlap(question.prompt, a.prompt))[0];
      if (related) {
        const relatedSignature = answerSignature(related);
        if (!used.has(relatedSignature)) planned.push({ question: related });
        used.add(relatedSignature);
      }
      reopened.push({ question: question.prompt, previousAnswer: value, nextQuestion: related?.prompt || null });
      continue;
    }
    const kept = replacement || question;
    if (used.has(signature)) continue;
    planned.push({ question: kept, value });
    used.add(signature);
    retained.push({ question: kept.prompt, answer: value });
  }

  for (const question of next.questions) {
    const signature = answerSignature(question);
    if (!used.has(signature)) planned.push({ question });
  }

  const answers = {};
  const questions = planned.slice(0, aiQuestionCount.max).map(({ question, value }, index) => {
    const id = `q${index + 1}`;
    if (value) answers[id] = value;
    return { ...question, id };
  });
  return { analysis: { ...next, questions }, answers, diff: { changes, retained, reopened } };
}

export function updateAnswers(brief, submitted) {
  const validQuestions = new Set(brief.analysis.questions.map(question => question.id));
  if (Object.keys(submitted).some(id => !validQuestions.has(id))) {
    throw new RequestError(422, 'The submitted answer refers to a question outside this brief revision.');
  }
  return { ...brief.answers, ...submitted };
}

export function finalizeBrief(brief, answers = brief.answers) {
  const unanswered = brief.analysis.questions.filter(question => !answers[question.id]);
  if (unanswered.length) throw new RequestError(422, `Answer the ${unanswered.length} remaining scope ${unanswered.length === 1 ? 'question' : 'questions'} before finalizing.`);
  const report = makeReport({ ...brief, answers });
  return { ...report, reviewRequirements: [...report.confirmed, ...report.decisions.filter(decision => decision.answer === 'yes')
    .map(decision => ({ title: decision.scope, evidence: `Client answered Yes to “${decision.prompt}”`, acceptance: decision.acceptance }))] };
}
