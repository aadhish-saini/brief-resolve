export type ProjectStatus =
  | 'Draft'
  | 'In Clarification'
  | 'Ready for Development'
  | 'In Progress'
  | 'Under Review'
  | 'Completed'
  | 'On Hold';

export type PacketStatus =
  | 'Draft'
  | 'Needs Clarification'
  | 'Pending Client Approval'
  | 'Verified'
  | 'Shared with Developer';

export type ChangeRequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'
  | 'Completed';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export interface ProjectInputDocument {
  id: string;
  name: string;
  type: string;
  sizeLabel: string;
  uploadedAt: string;
}

export interface ProjectInputData {
  description: string;
  pastedConversation: string;
  requirements: string;
  referenceLinks: string[];
  documents: ProjectInputDocument[];
  lastSavedAt: string;
}

export interface ClarificationQuestion {
  id: string;
  category: 'missing' | 'ambiguous' | 'conflicting';
  question: string;
  whyNeeded: string;
  sourceExcerpt?: string;
  answer?: string;
  status: 'Pending' | 'Answered' | 'Skipped';
  priority: PriorityLevel;
}

export interface PacketVersionSnapshot {
  version: number;
  createdAt: string;
  note: string;
  author: string;
  sections: PacketSections;
}

export interface PacketSections {
  overview: string;
  objectives: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  scope: string[];
  deliverables: string[];
  technicalRequirements: string[];
  timeline: string;
  budget: string;
  assumptions: string[];
  dependencies: string[];
  constraints: string[];
  unresolvedQuestions: string[];
  clientApprovalNote: string;
}

export interface ProjectPacket {
  id: string;
  packetCode: string;
  projectId: string;
  projectName: string;
  generatedDate: string;
  lastUpdated: string;
  status: PacketStatus;
  version: number;
  sharedWithDeveloper: boolean;
  approvedAt?: string;
  sections: PacketSections;
  versions: PacketVersionSnapshot[];
}

export interface ActivityEntry {
  id: string;
  projectId: string;
  projectName: string;
  type: string;
  description: string;
  actor: string;
  timestamp: string;
}

export interface ChangeRequestItem {
  id: string;
  projectId: string;
  title: string;
  description: string;
  relatedRequirement: string;
  reason: string;
  priority: PriorityLevel;
  submittedDate: string;
  status: ChangeRequestStatus;
  developerResponse?: string;
  resultingVersion?: number;
}

export interface AiWorkflowRequirement {
  title: string;
  evidence: string;
  acceptance: string;
  skill: string;
}

export interface AiWorkflowQuestion {
  id: string;
  prompt: string;
  reason: string;
  yesScope: string;
  noScope: string;
  acceptance: string;
  skill: string;
}

export interface AiWorkflowAnalysis {
  title: string;
  mode: 'ai' | 'standard';
  requirements: AiWorkflowRequirement[];
  questions: AiWorkflowQuestion[];
  assumptions: string[];
}

export interface AiWorkflowReportDecision {
  prompt: string;
  answer: 'yes' | 'no';
  scope: string;
  acceptance: string;
}

export interface AiWorkflowReport {
  title: string;
  source: string;
  mode: 'ai' | 'standard';
  confirmed: Array<{ title: string; evidence: string; acceptance: string }>;
  reviewRequirements?: Array<{ title: string; evidence: string; acceptance: string }>;
  decisions: AiWorkflowReportDecision[];
<<<<<<< HEAD
  kickoffDecisions?: Array<{
    id: string;
    requirement: { title: string; evidence: string };
    question: string;
    decision: 'yes' | 'no';
    resolution: string;
    resolvedAt: string;
  }>;
=======
  kickoffDecisions?: Array<{ id: string; requirement: { title: string; evidence: string }; question: string;
    decision: 'yes' | 'no'; resolution: string; resolvedAt: string }>;
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
  coreSkills: string[];
  skills: string[];
  assumptions: string[];
}

export interface AiWorkflowState {
  ownerId?: string;
  source: string;
  analysis: AiWorkflowAnalysis;
  answers: Record<string, 'yes' | 'no'>;
  report: AiWorkflowReport | null;
  rev: number;
  updated: number;
  persistedTo: 'supabase' | 'local';
}

export interface ClientProject {
  id: string;
  name: string;
  description: string;
  category: string;
  createdAt: string;
  lastUpdated: string;
  status: ProjectStatus;
  progress: number;
  assignedDeveloperId: string | null;
  assignedDeveloperName: string | null;
  targetDate?: string;
  inputs: ProjectInputData;
  clarifications: ClarificationQuestion[];
  packet: ProjectPacket;
  activities: ActivityEntry[];
  changeRequests: ChangeRequestItem[];
  aiWorkflow?: AiWorkflowState;
}

export interface DeveloperProfile {
  id: string;
  name: string;
  headline: string;
  initials: string;
  accentColor: string;
  skills: string[];
  technologies: string[];
  experience: string;
  experienceYears: number;
  portfolioUrl: string;
  availability: 'Available' | 'Limited' | 'Booked';
  bio: string;
}

export interface ChatMessage {
  id: string;
  sender: 'client' | 'developer';
  text: string;
  timestamp: string;
  status: 'Sent' | 'Delivered' | 'Read';
  attachmentName?: string;
}

export interface ConversationThread {
  id: string;
  developerId: string;
  developerName: string;
  developerInitials: string;
  projectId: string;
  projectName: string;
  unreadCount: number;
  lastTimestamp: string;
  messages: ChatMessage[];
}

export interface NotificationEntry {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  unread: boolean;
  href: string;
}
