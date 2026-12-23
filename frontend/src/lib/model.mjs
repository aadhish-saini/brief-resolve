export const skills = ['Frontend', 'Backend', 'E-commerce', 'Payments', 'Booking', 'UX design', 'Data & reporting', 'Automation'];
export const projectRequestLength = { min: 3, max: 6000 };
export const aiQuestionCount = { min: 15, max: 30 };
export const currencies = ['USD', 'INR', 'EUR', 'GBP'];
export const engagements = { fixed: 'Fixed-scope projects', hourly: 'Hourly contracts', flexible: 'Fixed-scope or hourly' };
export const clientTeamSizes = { solo: 'Just me', small: '2–10 people', medium: '11–50 people', large: '51+ people' };
export const clientChannels = { email: 'Email', chat: 'Chat', calls: 'Scheduled calls' };

const domainSkills = [
  ['E-commerce', /\b(?:storefront|product catalog|shoppers?|wa\.me|whats\s?app|online orders?)\b/i],
  ['Booking', /\b(?:appointments?|bookings?|book a slot|reservations?)\b/i],
  ['Payments', /\b(?:online payments?|checkout|payment provider|card payments?)\b/i],
  ['Data & reporting', /\b(?:reporting dashboards?|analytics|csv export)\b/i],
];

export function makeReport(project) {
  const confirmed = project.analysis.requirements.map(item => ({ title: item.title, evidence: item.evidence, acceptance: item.acceptance }));
  const decisions = project.analysis.questions.map(question => ({
    prompt: question.prompt, answer: project.answers[question.id],
    scope: project.answers[question.id] === 'yes' ? question.yesScope : question.noScope,
    acceptance: project.answers[question.id] === 'yes' ? question.acceptance : '',
  }));
  const selected = project.analysis.questions.filter(question => project.answers[question.id] === 'yes');
  const coreSkills = [...new Set(project.analysis.requirements.flatMap(item => [item.skill, ...domainSkills.filter(([, pattern]) => pattern.test(item.evidence)).map(([skill]) => skill)]))];
  const skillsNeeded = [...new Set([...coreSkills, ...selected.map(item => item.skill)])];
  return { title: project.title, source: project.source, mode: project.analysis.mode, confirmed, decisions, coreSkills, skills: skillsNeeded, assumptions: project.analysis.assumptions };
}

export function rankDevelopers(report, developers) {
  const priority = new Set(report.coreSkills || []);
  const weight = skill => priority.has(skill) ? 2 : 1;
  const total = report.skills.reduce((sum, skill) => sum + weight(skill), 0);
  return developers.map(developer => {
    const matches = report.skills.filter(skill => developer.skills.includes(skill));
    const points = matches.reduce((sum, skill) => sum + weight(skill), 0);
    return { ...developer, matches, score: Math.round(points / Math.max(total, 1) * 100) };
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}
