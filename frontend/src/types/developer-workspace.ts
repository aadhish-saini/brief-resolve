export type DevProjectStatus = 'Active' | 'Pending' | 'Completed' | 'On Hold';

export interface DevFileItem {
  id: string;
  name: string;
  type: 'PDF' | 'DOCX' | 'IMAGE' | 'SPREADSHEET' | 'LINK' | 'OTHER';
  sizeLabel: string;
  projectId: string;
  projectName: string;
  uploadedBy: string;
  origin: 'client' | 'developer';
  uploadDate: string;
  url?: string | null;
}

export interface DevDeliverable {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  submissionStatus: 'Pending' | 'In Progress' | 'Submitted';
  clientReviewStatus: 'Awaiting Submission' | 'In Review' | 'Approved' | 'Changes Requested';
  attachmentName?: string;
}

export interface DevChangeRequest {
  id: string;
  title: string;
  description: string;
  reason: string;
  submittedDate: string;
  status: 'Submitted' | 'Under Review' | 'Approved' | 'Rejected';
  developerResponse?: string;
}

export interface DevPacketSummary {
  packetCode: string;
  version: number;
  status: 'Verified' | 'Shared with Developer' | 'Pending Client Approval' | 'Needs Clarification';
  overview: string;
  objectives: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  technicalRequirements: string[];
  scope: string[];
  deliverables: string[];
  constraints: string[];
  assumptions: string[];
  pendingDecisions: string[];
}

export interface DevProject {
  id: string;
  title: string;
  clientId?: string | null;
  clientName: string;
  clientEmail: string;
  clientInitials: string;
  clientAvatarUrl?: string | null;
  category?: string;
  conversationId?: string | null;
  rawStatus?: string;
  description: string;
  status: DevProjectStatus;
  startDate: string;
  deadline: string;
  lastUpdated: string;
  progress: number;
  budget?: string;
  brief: DevPacketSummary;
  deliverables: DevDeliverable[];
  changeRequests: DevChangeRequest[];
}

export interface DevProjectRequest {
  id: string;
  projectId: string;
  clientName: string;
  clientInitials: string;
  projectTitle: string;
  description: string;
  requiredSkills: string[];
  experienceLevel: string;
  budgetRange?: string;
  timeline?: string;
  dateReceived: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface DevChatMessage {
  id: string;
  clientMessageId?: string | null;
  senderId?: string | null;
  sender: 'client' | 'developer';
  isMine?: boolean;
  text: string;
  timestamp: string;
  createdAt?: string;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  attachmentName?: string;
  localStatus?: 'sending' | 'failed';
  errorMessage?: string;
}

export interface DevConversation {
  id: string;
  clientName: string;
  clientInitials: string;
  clientAvatarUrl?: string | null;
  projectId: string | null;
  projectName: string | null;
  unreadCount: number;
  undeliveredCount?: number;
  lastMessagePreview?: string;
  lastTimestamp: string;
  lastTimestampIso?: string;
  messagesLoaded?: boolean;
  hasMore?: boolean;
  oldestCursor?: string | null;
  messages: DevChatMessage[];
}

export interface DevNotification {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  unread: boolean;
  href: string;
}

export interface DevPortfolioEntry {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  contribution: string;
  liveUrl?: string;
  githubUrl?: string;
}

export interface DevWorkExperience {
  id: string;
  company: string;
  role: string;
  duration: string;
  responsibilities: string;
}

export interface DevEducationEntry {
  id: string;
  institution: string;
  degree: string;
  year: string;
}

export interface DevEditableProfile {
  fullName: string;
  email: string;
  avatarUrl: string | null;
  title: string;
  bio: string;
  location: string;
  phone: string;
  totalExperience: string;
  technicalSkills: {
    languages: string[];
    frameworks: string[];
    databases: string[];
    tools: string[];
  };
  professionalSkills: string[];
  experience: DevWorkExperience[];
  portfolio: DevPortfolioEntry[];
  education: DevEducationEntry[];
  certifications: string[];
  workTypes: string[];
  availability: 'Available' | 'Busy' | 'Not Available';
  pricingPreference: string;
  preferredDuration: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  isPreviewUser: boolean;
}
