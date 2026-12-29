import type {
  ActivityEntry,
  AiWorkflowAnalysis,
  AiWorkflowReport,
  ClientProject,
  PacketStatus,
  PacketVersionSnapshot,
  ProjectPacket,
} from '@/types/workspace';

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
    packetStatus?: string;
    packetUpdatedAt?: string;
    shared: boolean;
    createdAt?: string;
    packetVersions?: PacketVersionSnapshot[];
    activities?: Array<{
      id: string;
      type: string;
      description: string;
      actor: string;
      createdAt: string;
    }>;
  };
}

const ACTIVITY_LABELS: Record<string, string> = {
  ai_clarification_started: 'Clarification Started',
  project_report_saved: 'Project Brief Finalized',
  report_saved: 'Project Brief Finalized',
  scope_revised: 'Scope Revised',
  kickoff_blocker_flagged: 'Kickoff Blocker Flagged',
  kickoff_blocker_resolved: 'Kickoff Blocker Resolved',
  kickoff_started: 'Development Kickoff Started',
  packet_shared: 'Packet Shared with Developer',
  project_created: 'Project Created',
  developer_invited: 'Developer Invited',
  developer_accepted: 'Developer Accepted Project',
  change_request_submitted: 'Change Request Submitted',
  change_request_updated: 'Change Request Updated',
};

export function formatActivityType(type: string): string {
  const key = type.trim().toLowerCase();
  if (ACTIVITY_LABELS[key]) return ACTIVITY_LABELS[key];
  if (type.includes('_')) {
    return type
      .split('_')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }
  return type;
}

export function formatDateLabel(value: string | number | undefined): string {
  if (!value) return 'Recently';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildPacketMarkdown(packet: ProjectPacket): string {
  const s = packet.sections;
  return [
    `# ${packet.projectName} — Project Packet (${packet.packetCode} v${packet.version})`,
    `Status: ${packet.status}`,
    `Last Updated: ${packet.lastUpdated}`,
    '',
    '## 1. Project Overview',
    s.overview,
    '',
    '## 2. Objectives',
    ...(s.objectives.length ? s.objectives.map((i) => `- ${i}`) : ['- None']),
    '',
    '## 3. Functional Requirements',
    ...(s.functionalRequirements.length ? s.functionalRequirements.map((i) => `- ${i}`) : ['- None']),
    '',
    '## 4. Non-Functional Requirements',
    ...(s.nonFunctionalRequirements.length ? s.nonFunctionalRequirements.map((i) => `- ${i}`) : ['- None']),
    '',
    '## 5. Project Scope',
    ...(s.scope.length ? s.scope.map((i) => `- ${i}`) : ['- None']),
    '',
    '## 6. Deliverables',
    ...(s.deliverables.length ? s.deliverables.map((i) => `- ${i}`) : ['- None']),
    '',
    '## 7. Timeline',
    s.timeline,
    '',
    '## 8. Excluded or Deferred',
    ...(s.constraints.length ? s.constraints.map((i) => `- ${i}`) : ['- None']),
    '',
    '## 9. Unresolved Questions',
    ...(s.unresolvedQuestions.length ? s.unresolvedQuestions.map((i) => `- ${i}`) : ['- None']),
  ].join('\n');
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

  const createdDate = formatDateLabel(apiProj.workspace?.createdAt || apiProj.updated || Date.now());
  const updatedDate = formatDateLabel(apiProj.workspace?.packetUpdatedAt || apiProj.updated || Date.now());
  const packetCode =
    apiProj.workspace?.packetCode ||
    `BR-${apiProj.id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()}`;

  const included = report
    ? report.decisions.filter((d) => d.answer === 'yes').map((d) => d.scope)
    : [];
  const excluded = report
    ? report.decisions.filter((d) => d.answer === 'no').map((d) => d.scope)
    : [];
  const openQuestions = apiProj.analysis.questions
    .filter((q) => !answers[q.id])
    .map((q) => q.prompt);

  const shared = Boolean(apiProj.workspace?.shared);
  const packetStatus: PacketStatus = shared
    ? 'Shared with Developer'
    : report
      ? 'Verified'
      : 'Needs Clarification';

  const mappedVersions: PacketVersionSnapshot[] = Array.isArray(apiProj.workspace?.packetVersions)
    ? apiProj.workspace.packetVersions.map((v) => ({
        ...v,
        createdAt: formatDateLabel(v.createdAt),
      }))
    : [];

  const mappedActivities: ActivityEntry[] =
    Array.isArray(apiProj.workspace?.activities) && apiProj.workspace.activities.length > 0
      ? apiProj.workspace.activities.map((a) => ({
          id: a.id,
          projectId: apiProj.id,
          projectName: apiProj.title,
          type: formatActivityType(a.type),
          description: a.description,
          actor: a.actor,
          timestamp: formatDateLabel(a.createdAt),
        }))
      : [
          {
            id: `act-${apiProj.id}-init`,
            projectId: apiProj.id,
            projectName: apiProj.title,
            type: 'Clarification Started',
            description:
              apiProj.analysis.mode === 'ai'
                ? `AI generated ${totalQuestions} clarification questions.`
                : `Started standard checklist (${totalQuestions} questions).`,
            actor: options.actorName,
            timestamp: createdDate,
          },
        ];

  return {
    id: apiProj.id,
    name: apiProj.title,
    description: apiProj.source.slice(0, 200),
    category: 'AI Clarified Project',
    createdAt: createdDate,
    lastUpdated: updatedDate,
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
      lastSavedAt: updatedDate,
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
      generatedDate: createdDate,
      lastUpdated: updatedDate,
      status: packetStatus,
      version: apiProj.workspace?.packetVersion ?? (report ? 2 : 1),
      sharedWithDeveloper: shared,
      approvedAt: report ? updatedDate : undefined,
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
        constraints: excluded,
        unresolvedQuestions: report ? [] : openQuestions,
        clientApprovalNote: report
          ? `Approved and finalized on ${updatedDate}.`
          : 'Pending clarification decisions and client approval.',
      },
      versions: mappedVersions,
    },
    activities: mappedActivities,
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
