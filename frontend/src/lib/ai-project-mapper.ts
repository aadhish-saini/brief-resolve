import type { AiWorkflowAnalysis, AiWorkflowReport, ClientProject } from '@/types/workspace';

export interface AiClarifyApiProject {
  id: string;
  title: string;
  source: string;
  analysis: AiWorkflowAnalysis;
  answers?: Record<string, 'yes' | 'no'>;
  report?: AiWorkflowReport | null;
  rev: number;
  updated: number;
  workspace?: {
    assignedDeveloperId: string | null;
    assignedDeveloperName: string | null;
    packetCode?: string;
    packetVersion?: number;
    shared: boolean;
    createdAt?: string;
  };
}

/**
 * Maps the `/api/ai/clarify` payload into a `ClientProject` without duplicating
 * mapping logic across modal creation and direct project hydration.
 */
export function mapAiApiProjectToClientProject(
  apiProj: AiClarifyApiProject,
  options: {
    ownerId?: string;
    actorName: string;
    persistedTo: 'supabase' | 'local';
  }
): ClientProject {
  const answers = apiProj.answers ?? {};
  const report = apiProj.report ?? null;
  const totalQuestions = apiProj.analysis.questions.length;
  const answeredCount = Object.keys(answers).length;
  const progress = report
    ? 100
    : totalQuestions > 0
      ? Math.max(15, Math.min(90, Math.round((answeredCount / totalQuestions) * 85) + 5))
      : 15;

  const today = new Date(apiProj.workspace?.createdAt || apiProj.updated || Date.now()).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const packetCode = apiProj.workspace?.packetCode || `BR-${apiProj.id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()}`;

  const included = report
    ? report.decisions.filter((d) => d.answer === 'yes').map((d) => d.scope)
    : [];
  const excluded = report
    ? report.decisions.filter((d) => d.answer === 'no').map((d) => d.scope)
    : [];

  return {
    id: apiProj.id,
    name: apiProj.title,
    description: apiProj.source.slice(0, 200),
    category: 'AI Clarified Project',
    createdAt: today,
    lastUpdated: 'Just now',
    status: report ? 'Ready for Development' : 'In Clarification',
    progress,
    assignedDeveloperId: apiProj.workspace?.assignedDeveloperId || null,
    assignedDeveloperName: apiProj.workspace?.assignedDeveloperName || null,
    inputs: {
      description: apiProj.title,
      pastedConversation: apiProj.source,
      requirements: '',
      referenceLinks: [],
      documents: [],
      lastSavedAt: 'Just now',
    },
    clarifications: apiProj.analysis.questions.map((q) => {
      const choice = answers[q.id];
      return {
        id: q.id,
        category: 'missing' as const,
        question: q.prompt,
        whyNeeded: q.reason,
        answer: choice ? (choice === 'yes' ? 'Yes' : 'No') : undefined,
        status: choice ? ('Answered' as const) : ('Pending' as const),
        priority: 'High' as const,
      };
    }),
    packet: {
      id: `pkt-${apiProj.id}`,
      packetCode,
      projectId: apiProj.id,
      projectName: apiProj.title,
      generatedDate: today,
      lastUpdated: today,
      status: report ? 'Verified' : 'Needs Clarification',
      version: apiProj.workspace?.packetVersion ?? (report ? 2 : 1),
      sharedWithDeveloper: apiProj.workspace?.shared || false,
      approvedAt: report ? today : undefined,
      sections: {
        overview: report
          ? `Project report generated from ${report.decisions.length} clarification decisions.`
          : apiProj.source.slice(0, 400),
        objectives: apiProj.analysis.requirements.map((r) => r.title),
        functionalRequirements: included,
        nonFunctionalRequirements: [],
        scope: included,
        deliverables: included,
        technicalRequirements: report ? report.skills : [],
        timeline: 'To be confirmed with developer',
        budget: '',
        assumptions: apiProj.analysis.assumptions,
        dependencies: [],
        constraints: [],
        unresolvedQuestions: report ? excluded : apiProj.analysis.questions.map((q) => q.prompt),
        clientApprovalNote: report
          ? `Approved and finalized on ${today}.`
          : 'Pending clarification decisions and client approval.',
      },
      versions: [],
    },
    activities: [
      {
        id: `act-${Date.now()}`,
        projectId: apiProj.id,
        projectName: apiProj.title,
        type: 'ai_clarification_started',
        description:
          apiProj.analysis.mode === 'ai'
            ? `AI generated ${totalQuestions} clarification questions.`
            : `Started standard checklist (${totalQuestions} questions).`,
        actor: options.actorName,
        timestamp: 'Just now',
      },
    ],
    changeRequests: [],
    aiWorkflow: {
      ownerId: options.ownerId,
      source: apiProj.source,
      analysis: apiProj.analysis,
      answers,
      report,
      rev: apiProj.rev,
      updated: apiProj.updated,
      persistedTo: options.persistedTo,
    },
  };
}
