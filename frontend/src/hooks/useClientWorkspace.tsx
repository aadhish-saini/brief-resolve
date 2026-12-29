'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEMO_DEVELOPERS,
  INITIAL_CLIENT_NOTIFICATIONS,
  INITIAL_CLIENT_PROJECTS,
  INITIAL_CONVERSATIONS,
} from '@/data/demo-workspace-data';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import { mapAiApiProjectToClientProject, type AiClarifyApiProject } from '@/lib/ai-project-mapper';
import type {
  AiWorkflowReport,
  ChangeRequestItem,
  ClientProject,
  ConversationThread,
  DeveloperProfile,
  NotificationEntry,
  PacketStatus,
  PriorityLevel,
  ProjectInputDocument,
  ProjectStatus,
} from '@/types/workspace';

interface CurrentClientUser {
  fullName: string;
  email: string;
  avatarUrl: string | null;
  bio: string;
  isDemoUser: boolean;
}

export interface MarketplaceFilters {
  skill: string;
  experience: string;
  availability: string;
  maxRate: string;
  location: string;
  sortBy: string;
}

const DEFAULT_MARKETPLACE_FILTERS: MarketplaceFilters = {
  skill: '',
  experience: '',
  availability: '',
  maxRate: '',
  location: '',
  sortBy: '',
};

interface ClientWorkspaceContextValue {
  user: CurrentClientUser;
  isHydrated: boolean;
  projectLoadError: string;
  updateProfile: (patch: Partial<Pick<CurrentClientUser, 'fullName' | 'bio'>>) => void;
  projects: ClientProject[];
  developers: DeveloperProfile[];
  conversations: ConversationThread[];
  notifications: NotificationEntry[];
  isCreateModalOpen: boolean;
  openCreateModal: () => void;
  closeCreateModal: () => void;
  marketplaceQuery: string;
  setMarketplaceQuery: (query: string) => void;
  marketplaceFilters: MarketplaceFilters;
  updateMarketplaceFilters: (patch: Partial<MarketplaceFilters>) => void;
  resetMarketplaceFilters: () => void;
  marketplacePage: number;
  setMarketplacePage: (page: number) => void;
  marketplaceSkills: string[];
  marketplaceLocations: string[];
  setMarketplaceFacets: (facets: { skills: string[]; locations: string[] }) => void;
  createProject: (input: {
    name: string;
    description: string;
    category: string;
    initialMessage: string;
    targetDate?: string;
  }) => ClientProject;
  addAiProject: (project: ClientProject) => void;
  saveAiAnswer: (projectId: string, questionId: string, value: 'yes' | 'no', rev: number) => void;
  saveAiReport: (projectId: string, report: AiWorkflowReport, rev: number) => void;
  saveProjectInputs: (
    projectId: string,
    patch: {
      description: string;
      pastedConversation: string;
      requirements: string;
      referenceLinks: string[];
      documents: ProjectInputDocument[];
    }
  ) => void;
  runMockAiAnalysis: (projectId: string) => void;
  answerClarification: (
    projectId: string,
    questionId: string,
    answer: string,
    status: 'Answered' | 'Skipped'
  ) => void;
  approvePacket: (projectId: string) => { ok: boolean; error?: string };
  sharePacketWithDeveloper: (projectId: string) => void;
  assignDeveloper: (projectId: string, developerId: string) => void;
  submitChangeRequest: (
    projectId: string,
    input: {
      title: string;
      description: string;
      relatedRequirement: string;
      reason: string;
      priority: PriorityLevel;
    }
  ) => void;
  updateChangeRequestStatus: (
    projectId: string,
    changeRequestId: string,
    status: ChangeRequestItem['status']
  ) => void;
  sendMessage: (conversationId: string, text: string, attachmentName?: string) => void;
  startConversation: (developerId: string, projectId: string) => string;
  markConversationRead: (conversationId: string) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (notificationId: string) => void;
}

const STORAGE_KEY = 'briefresolve_client_workspace_v1';

const DEFAULT_DEMO_USER: CurrentClientUser = {
  fullName: 'Claire Bennett',
  email: 'claire@briefresolve.demo',
  avatarUrl: null,
  bio: 'Product lead managing website and SaaS brief discovery.',
  isDemoUser: true,
};

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'new-project'
  );
}

const ClientWorkspaceContext = createContext<ClientWorkspaceContextValue | null>(null);

export function ClientWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const live = isSupabaseConfigured();
  const [user, setUser] = useState<CurrentClientUser>(live ? { fullName: 'Client', email: '', avatarUrl: null, bio: '', isDemoUser: false } : DEFAULT_DEMO_USER);
  const [projects, setProjects] = useState<ClientProject[]>(live ? [] : INITIAL_CLIENT_PROJECTS);
  const [isHydrated, setIsHydrated] = useState(false);
  const [projectLoadError, setProjectLoadError] = useState('');
  const [conversations, setConversations] =
    useState<ConversationThread[]>(live ? [] : INITIAL_CONVERSATIONS);
  const [notifications, setNotifications] =
    useState<NotificationEntry[]>(live ? [] : INITIAL_CLIENT_NOTIFICATIONS);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [marketplaceQuery, setMarketplaceQuery] = useState('');
  const [marketplaceFilters, setMarketplaceFilters] = useState<MarketplaceFilters>(
    DEFAULT_MARKETPLACE_FILTERS
  );
  const [marketplacePage, setMarketplacePage] = useState(1);
  const [marketplaceSkills, setMarketplaceSkills] = useState<string[]>([]);
  const [marketplaceLocations, setMarketplaceLocations] = useState<string[]>([]);

  const updateMarketplaceFilters = useCallback((patch: Partial<MarketplaceFilters>) => {
    setMarketplaceFilters((prev) => ({ ...prev, ...patch }));
    setMarketplacePage(1);
  }, []);

  const resetMarketplaceFilters = useCallback(() => {
    setMarketplaceQuery('');
    setMarketplaceFilters(DEFAULT_MARKETPLACE_FILTERS);
    setMarketplacePage(1);
  }, []);

  const setMarketplaceFacets = useCallback(
    (facets: { skills: string[]; locations: string[] }) => {
      setMarketplaceSkills(facets.skills);
      setMarketplaceLocations(facets.locations);
    },
    []
  );

  // Hydrate authenticated Supabase user when configured
  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createSupabaseBrowserClient();
    getBrowserWorkspaceUser(supabase).then(async ({ data }) => {
      const authUser = data.user;
      if (authUser) {
        const { data: profileRow } = await supabase
          .from('profiles')
          .select('full_name, bio, avatar_url')
          .eq('user_id', authUser.id)
          .maybeSingle();

        setUser({
          fullName:
            profileRow?.full_name ||
            (authUser.user_metadata?.full_name as string | undefined) ||
            (authUser.user_metadata?.name as string | undefined) ||
            authUser.email?.split('@')[0] ||
            'Client User',
          email: authUser.email ?? '',
          avatarUrl:
            profileRow?.avatar_url ||
            (authUser.user_metadata?.avatar_url as string | undefined) ||
            (authUser.user_metadata?.picture as string | undefined) ||
            null,
          bio: profileRow?.bio ?? '',
          isDemoUser: false,
        });
      }
    });
  }, []);

  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    fetch('/api/ai/clarify?projects=1', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Could not load your projects.');
        const items = (payload.projects as AiClarifyApiProject[]).map(project => mapAiApiProjectToClientProject(project, {
          ownerId: payload.ownerId, actorName: 'Client', persistedTo: 'supabase',
        }));
        if (!controller.signal.aborted) setProjects(items);
      })
      .catch(error => { if (!controller.signal.aborted) setProjectLoadError(error.message || 'Could not load your projects.'); })
      .finally(() => { if (!controller.signal.aborted) setIsHydrated(true); });
    return () => controller.abort();
  }, [live]);

  // Persist demo workspace state locally across page refreshes (never overwrite before reading!)
  useEffect(() => {
    if (live) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          projects?: ClientProject[];
          conversations?: ConversationThread[];
          notifications?: NotificationEntry[];
        };
        if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          setProjects((prev) => {
            // Preserve any projects added synchronously before hydration settled
            const savedIds = new Set(parsed.projects!.map((p) => p.id));
            const fresh = prev.filter((p) => !savedIds.has(p.id) && p.aiWorkflow);
            return fresh.length > 0 ? [...fresh, ...parsed.projects!] : parsed.projects!;
          });
        }
        if (Array.isArray(parsed.conversations)) {
          setConversations(parsed.conversations);
        }
        if (Array.isArray(parsed.notifications)) {
          setNotifications(parsed.notifications);
        }
      }
    } catch {
      // Fallback safely to initial demo dataset
    } finally {
      setIsHydrated(true);
    }
  }, [live]);

  useEffect(() => {
    if (live || !isHydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ projects, conversations, notifications })
      );
    } catch {
      // Ignore quota errors
    }
  }, [live, isHydrated, projects, conversations, notifications]);

  const updateProfile = useCallback(
    (patch: Partial<Pick<CurrentClientUser, 'fullName' | 'bio'>>) => {
      setUser((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const createProject = useCallback(
    (input: {
      name: string;
      description: string;
      category: string;
      initialMessage: string;
      targetDate?: string;
    }): ClientProject => {
      const baseId = slugify(input.name);
      const id = projects.some((p) => p.id === baseId)
        ? `${baseId}-${Date.now().toString().slice(-4)}`
        : baseId;
      const packetCode = `BR-PKT-${110 + projects.length}`;
      const today = 'Just now';

      const newProject: ClientProject = {
        id,
        name: input.name.trim(),
        description: input.description.trim() || 'New project intake awaiting AI clarification.',
        category: input.category,
        createdAt: 'Today',
        lastUpdated: today,
        status: 'Draft',
        progress: 15,
        assignedDeveloperId: null,
        assignedDeveloperName: null,
        targetDate: input.targetDate || undefined,
        inputs: {
          description: input.description.trim(),
          pastedConversation: input.initialMessage.trim(),
          requirements: '',
          referenceLinks: [],
          documents: [],
          lastSavedAt: today,
        },
        clarifications: [],
        packet: {
          id: `pkt-${id}`,
          packetCode,
          projectId: id,
          projectName: input.name.trim(),
          generatedDate: 'Not generated yet',
          lastUpdated: today,
          status: 'Draft',
          version: 1,
          sharedWithDeveloper: false,
          sections: {
            overview: input.description.trim() || input.initialMessage.trim(),
            objectives: [],
            functionalRequirements: [],
            nonFunctionalRequirements: [],
            scope: [],
            deliverables: [],
            technicalRequirements: [],
            timeline: input.targetDate ? `Target date: ${input.targetDate}` : 'To be confirmed',
            budget: '',
            assumptions: [],
            dependencies: [],
            constraints: [],
            unresolvedQuestions: ['Run AI Analysis from Input Workspace to extract clarifications.'],
            clientApprovalNote: 'Draft packet awaiting AI analysis and client review.',
          },
          versions: [
            {
              version: 1,
              createdAt: 'Today',
              note: 'Initial draft created from Create Project workflow.',
              author: user.fullName,
              sections: {
                overview: input.description.trim() || input.initialMessage.trim(),
                objectives: [],
                functionalRequirements: [],
                nonFunctionalRequirements: [],
                scope: [],
                deliverables: [],
                technicalRequirements: [],
                timeline: input.targetDate ? `Target date: ${input.targetDate}` : 'To be confirmed',
                budget: '',
                assumptions: [],
                dependencies: [],
                constraints: [],
                unresolvedQuestions: ['Run AI Analysis to identify missing details.'],
                clientApprovalNote: 'Draft.',
              },
            },
          ],
        },
        activities: [
          {
            id: `act-${Date.now()}`,
            projectId: id,
            projectName: input.name.trim(),
            type: 'Project Created',
            description: `Created "${input.name.trim()}" and saved initial project input.`,
            actor: user.fullName,
            timestamp: today,
          },
        ],
        changeRequests: [],
      };

      setProjects((prev) => [newProject, ...prev]);
      setNotifications((prev) => [
        {
          id: `n-${Date.now()}`,
          title: `Created project: ${newProject.name}`,
          description: 'Open Input Workspace and click Analyze with AI to generate clarifications.',
          timestamp: 'Just now',
          unread: true,
          href: `/client/projects/${newProject.id}?tab=input`,
        },
        ...prev,
      ]);

      return newProject;
    },
    [projects, user.fullName]
  );

  const saveProjectInputs = useCallback(
    (
      projectId: string,
      patch: {
        description: string;
        pastedConversation: string;
        requirements: string;
        referenceLinks: string[];
        documents: ProjectInputDocument[];
      }
    ) => {
      setProjects((prev) =>
        prev.map((project) =>
          project.id === projectId
            ? {
                ...project,
                description: patch.description || project.description,
                lastUpdated: 'Just now',
                inputs: { ...patch, lastSavedAt: 'Just now' },
                activities: [
                  {
                    id: `act-${Date.now()}`,
                    projectId,
                    projectName: project.name,
                    type: 'Input Added',
                    description: 'Saved updates to Input Workspace.',
                    actor: user.fullName,
                    timestamp: 'Just now',
                  },
                  ...project.activities,
                ],
              }
            : project
        )
      );
    },
    [user.fullName]
  );

  const runMockAiAnalysis = useCallback((projectId: string) => {
    setProjects((prev) =>
      prev.map((project) => {
        if (project.id !== projectId) return project;

        const hasQuestions = project.clarifications.length > 0;
        const generatedQuestions = hasQuestions
          ? project.clarifications
          : [
              {
                id: `clr-${Date.now()}-1`,
                category: 'missing' as const,
                question: `What are the must-have deliverables for the first release of ${project.name}?`,
                whyNeeded:
                  'Separating v1 essentials from later enhancements protects timeline and estimate accuracy.',
                status: 'Pending' as const,
                priority: 'High' as const,
              },
              {
                id: `clr-${Date.now()}-2`,
                category: 'ambiguous' as const,
                question: 'Are there existing brand assets, copy, or design guidelines ready?',
                whyNeeded:
                  'Missing content or brand assets is a common blocker before development starts.',
                sourceExcerpt: project.inputs.pastedConversation.slice(0, 120) || undefined,
                status: 'Pending' as const,
                priority: 'Medium' as const,
              },
            ];

        return {
          ...project,
          status: 'In Clarification' as ProjectStatus,
          progress: Math.max(project.progress, 40),
          lastUpdated: 'Just now',
          clarifications: generatedQuestions,
          packet: {
            ...project.packet,
            status: 'Needs Clarification' as PacketStatus,
            generatedDate: project.packet.generatedDate === 'Not generated yet' ? 'Today' : project.packet.generatedDate,
            lastUpdated: 'Just now',
          },
          activities: [
            {
              id: `act-${Date.now()}`,
              projectId,
              projectName: project.name,
              type: 'AI Analysis Completed',
              description: `Demo analysis prepared ${generatedQuestions.length} clarification question(s).`,
              actor: 'BriefResolve AI (Demo)',
              timestamp: 'Just now',
            },
            ...project.activities,
          ],
        };
      })
    );
  }, []);

  const answerClarification = useCallback(
    (
      projectId: string,
      questionId: string,
      answer: string,
      status: 'Answered' | 'Skipped'
    ) => {
      setProjects((prev) =>
        prev.map((project) => {
          if (project.id !== projectId) return project;
          const nextClarifications = project.clarifications.map((q) =>
            q.id === questionId ? { ...q, answer: status === 'Answered' ? answer.trim() : undefined, status } : q
          );
          const pendingHigh = nextClarifications.filter(
            (q) => q.status === 'Pending' && q.priority === 'High'
          ).length;
          const pendingAll = nextClarifications.filter((q) => q.status === 'Pending').length;
          const resolvedCount = nextClarifications.filter((q) => q.status !== 'Pending').length;
          const nextProgress =
            nextClarifications.length > 0
              ? Math.min(85, 35 + Math.round((resolvedCount / nextClarifications.length) * 45))
              : project.progress;

          const nextPacketStatus: PacketStatus =
            project.packet.status === 'Verified' || project.packet.status === 'Shared with Developer'
              ? project.packet.status
              : pendingHigh === 0 && pendingAll === 0
                ? 'Pending Client Approval'
                : 'Needs Clarification';

          return {
            ...project,
            progress: Math.max(project.progress, nextProgress),
            lastUpdated: 'Just now',
            clarifications: nextClarifications,
            packet: {
              ...project.packet,
              status: nextPacketStatus,
              lastUpdated: 'Just now',
              sections: {
                ...project.packet.sections,
                unresolvedQuestions: nextClarifications
                  .filter((q) => q.status === 'Pending')
                  .map((q) => q.question),
              },
            },
            activities: [
              {
                id: `act-${Date.now()}`,
                projectId,
                projectName: project.name,
                type:
                  status === 'Answered' ? 'Clarification Question Answered' : 'Question Skipped',
                description:
                  status === 'Answered'
                    ? `Answered: "${answer.trim().slice(0, 72)}"`
                    : 'Deferred a clarification question for later review.',
                actor: user.fullName,
                timestamp: 'Just now',
              },
              ...project.activities,
            ],
          };
        })
      );
    },
    [user.fullName]
  );

  const approvePacket = useCallback(
    (projectId: string): { ok: boolean; error?: string } => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return { ok: false, error: 'Project not found.' };

      const pendingHigh = target.clarifications.filter(
        (q) => q.status === 'Pending' && q.priority === 'High'
      );
      if (pendingHigh.length > 0) {
        return {
          ok: false,
          error: `Resolve ${pendingHigh.length} high-priority clarification question(s) before verifying this packet.`,
        };
      }

      setProjects((prev) =>
        prev.map((project) =>
          project.id === projectId
            ? {
                ...project,
                status:
                  project.status === 'Completed' ? 'Completed' : 'Ready for Development',
                progress: Math.max(project.progress, 85),
                lastUpdated: 'Just now',
                packet: {
                  ...project.packet,
                  status: project.packet.sharedWithDeveloper
                    ? 'Shared with Developer'
                    : 'Verified',
                  approvedAt: 'Today',
                  lastUpdated: 'Just now',
                  sections: {
                    ...project.packet.sections,
                    clientApprovalNote: `Approved and verified by ${user.fullName} (demo mode).`,
                  },
                },
                activities: [
                  {
                    id: `act-${Date.now()}`,
                    projectId,
                    projectName: project.name,
                    type: 'Project Packet Approved',
                    description: `Packet ${project.packet.packetCode} (v${project.packet.version}) marked Verified.`,
                    actor: user.fullName,
                    timestamp: 'Just now',
                  },
                  ...project.activities,
                ],
              }
            : project
        )
      );
      return { ok: true };
    },
    [projects, user.fullName]
  );

  const sharePacketWithDeveloper = useCallback(
    (projectId: string) => {
      setProjects((prev) =>
        prev.map((project) =>
          project.id === projectId
            ? {
                ...project,
                lastUpdated: 'Just now',
                packet: {
                  ...project.packet,
                  sharedWithDeveloper: true,
                  status:
                    project.packet.status === 'Verified'
                      ? 'Shared with Developer'
                      : project.packet.status,
                  lastUpdated: 'Just now',
                },
                activities: [
                  {
                    id: `act-${Date.now()}`,
                    projectId,
                    projectName: project.name,
                    type: 'Packet Shared',
                    description: `Shared packet ${project.packet.packetCode} with ${
                      project.assignedDeveloperName ?? 'assigned developer'
                    }.`,
                    actor: user.fullName,
                    timestamp: 'Just now',
                  },
                  ...project.activities,
                ],
              }
            : project
        )
      );
    },
    [user.fullName]
  );

  const assignDeveloper = useCallback(
    (projectId: string, developerId: string) => {
      const dev = DEMO_DEVELOPERS.find((d) => d.id === developerId);
      if (!dev) return;

      setProjects((prev) =>
        prev.map((project) =>
          project.id === projectId
            ? {
                ...project,
                assignedDeveloperId: dev.id,
                assignedDeveloperName: dev.name,
                lastUpdated: 'Just now',
                activities: [
                  {
                    id: `act-${Date.now()}`,
                    projectId,
                    projectName: project.name,
                    type: 'Developer Assigned',
                    description: `Invited ${dev.name} to ${project.name}.`,
                    actor: user.fullName,
                    timestamp: 'Just now',
                  },
                  ...project.activities,
                ],
              }
            : project
        )
      );
    },
    [user.fullName]
  );

  const submitChangeRequest = useCallback(
    (
      projectId: string,
      input: {
        title: string;
        description: string;
        relatedRequirement: string;
        reason: string;
        priority: PriorityLevel;
      }
    ) => {
      setProjects((prev) =>
        prev.map((project) => {
          if (project.id !== projectId) return project;
          const cr: ChangeRequestItem = {
            id: `cr-${Date.now()}`,
            projectId,
            title: input.title.trim(),
            description: input.description.trim(),
            relatedRequirement: input.relatedRequirement.trim(),
            reason: input.reason.trim(),
            priority: input.priority,
            submittedDate: 'Today',
            status: 'Submitted',
          };
          return {
            ...project,
            lastUpdated: 'Just now',
            changeRequests: [cr, ...project.changeRequests],
            activities: [
              {
                id: `act-${Date.now()}`,
                projectId,
                projectName: project.name,
                type: 'Change Request Submitted',
                description: `Submitted change request: "${cr.title}".`,
                actor: user.fullName,
                timestamp: 'Just now',
              },
              ...project.activities,
            ],
          };
        })
      );
    },
    [user.fullName]
  );

  const updateChangeRequestStatus = useCallback(
    (
      projectId: string,
      changeRequestId: string,
      status: ChangeRequestItem['status']
    ) => {
      setProjects((prev) =>
        prev.map((project) => {
          if (project.id !== projectId) return project;
          const targetCr = project.changeRequests.find((c) => c.id === changeRequestId);
          if (!targetCr) return project;

          // Approving a change request ALWAYS appends an immutable new packet version
          const createsNewVersion = status === 'Approved' && targetCr.status !== 'Approved';
          const nextVersion = createsNewVersion
            ? project.packet.version + 1
            : project.packet.version;

          const updatedSections = createsNewVersion
            ? {
                ...project.packet.sections,
                functionalRequirements: [
                  ...project.packet.sections.functionalRequirements,
                  `${targetCr.title} (added via approved change request)`,
                ],
              }
            : project.packet.sections;

          const nextVersions = createsNewVersion
            ? [
                ...project.packet.versions,
                {
                  version: nextVersion,
                  createdAt: 'Just now',
                  note: `Approved change request: ${targetCr.title}`,
                  author: user.fullName,
                  sections: updatedSections,
                },
              ]
            : project.packet.versions;

          return {
            ...project,
            lastUpdated: 'Just now',
            packet: {
              ...project.packet,
              version: nextVersion,
              lastUpdated: createsNewVersion ? 'Just now' : project.packet.lastUpdated,
              sections: updatedSections,
              versions: nextVersions,
            },
            changeRequests: project.changeRequests.map((c) =>
              c.id === changeRequestId
                ? {
                    ...c,
                    status,
                    resultingVersion: createsNewVersion ? nextVersion : c.resultingVersion,
                  }
                : c
            ),
            activities: [
              {
                id: `act-${Date.now()}`,
                projectId,
                projectName: project.name,
                type:
                  status === 'Approved'
                    ? 'Change Request Approved'
                    : `Change Request ${status}`,
                description: createsNewVersion
                  ? `Approved "${targetCr.title}" and generated Packet v${nextVersion}.`
                  : `Marked "${targetCr.title}" as ${status}.`,
                actor: user.fullName,
                timestamp: 'Just now',
              },
              ...project.activities,
            ],
          };
        })
      );
    },
    [user.fullName]
  );

  const sendMessage = useCallback(
    (conversationId: string, text: string, attachmentName?: string) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId
            ? {
                ...conv,
                lastTimestamp: 'Just now',
                messages: [
                  ...conv.messages,
                  {
                    id: `m-${Date.now()}`,
                    sender: 'client',
                    text: text.trim(),
                    timestamp: 'Just now',
                    status: 'Sent',
                    attachmentName,
                  },
                ],
              }
            : conv
        )
      );
    },
    []
  );

  const startConversation = useCallback(
    (developerId: string, projectId: string): string => {
      const existing = conversations.find(
        (c) => c.developerId === developerId && c.projectId === projectId
      );
      if (existing) return existing.id;

      const dev = DEMO_DEVELOPERS.find((d) => d.id === developerId);
      const proj = projects.find((p) => p.id === projectId);
      const id = `conv-${Date.now()}`;
      const thread: ConversationThread = {
        id,
        developerId,
        developerName: dev?.name ?? 'Developer',
        developerInitials: dev?.initials ?? 'DV',
        projectId,
        projectName: proj?.name ?? 'General',
        unreadCount: 0,
        lastTimestamp: 'Just now',
        messages: [],
      };
      setConversations((prev) => [thread, ...prev]);
      return id;
    },
    [conversations, projects]
  );

  const addAiProject = useCallback(
    (project: ClientProject) => {
      setProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
    },
    []
  );

  const saveAiAnswer = useCallback(
    (projectId: string, questionId: string, value: 'yes' | 'no', rev: number) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId || !p.aiWorkflow) return p;
          const nextAnswers = { ...p.aiWorkflow.answers, [questionId]: value };
          const total = p.aiWorkflow.analysis.questions.length;
          const answered = Object.keys(nextAnswers).length;
          const progress = total > 0 ? Math.min(90, Math.round((answered / total) * 85) + 5) : p.progress;
          return {
            ...p,
            progress,
            lastUpdated: 'Just now',
            clarifications: p.clarifications.map((q) =>
              q.id === questionId
                ? {
                    ...q,
                    answer: value === 'yes' ? 'Yes' : 'No',
                    status: 'Answered' as const,
                  }
                : q
            ),
            aiWorkflow: {
              ...p.aiWorkflow,
              answers: nextAnswers,
              rev,
              updated: Date.now(),
            },
          };
        })
      );
    },
    []
  );

  const saveAiReport = useCallback(
    (projectId: string, report: AiWorkflowReport, rev: number) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId || !p.aiWorkflow) return p;
          const included = report.decisions
            .filter((d) => d.answer === 'yes')
            .map((d) => d.scope);
          const excluded = report.decisions
            .filter((d) => d.answer === 'no')
            .map((d) => d.scope);
          const nextVersion = p.packet.version + 1;
          const today = new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
          const nextSections = {
            ...p.packet.sections,
            overview: `Project report generated from ${report.decisions.length} clarification decisions.`,
            objectives: report.confirmed.map((c) => c.title),
            functionalRequirements: included,
            scope: included,
            deliverables: included,
            technicalRequirements: report.skills,
            assumptions: report.assumptions,
            constraints: excluded,
            unresolvedQuestions: [],
            clientApprovalNote: `Approved and finalized on ${today}.`,
          };
          return {
            ...p,
            status: 'Ready for Development' as ProjectStatus,
            progress: 100,
            lastUpdated: 'Just now',
            packet: {
              ...p.packet,
              status: 'Verified' as PacketStatus,
              version: nextVersion,
              lastUpdated: today,
              approvedAt: today,
              sections: nextSections,
              versions: [
                {
                  version: nextVersion,
                  createdAt: today,
                  note: 'Finalized from AI clarification decisions',
                  author: user.fullName,
                  sections: nextSections,
                },
                ...p.packet.versions,
              ],
            },
            activities: [
              {
                id: `act-${Date.now()}`,
                projectId: p.id,
                projectName: p.name,
                type: 'Project Brief Finalized',
                description: `Saved final project report (${included.length} included, ${excluded.length} deferred).`,
                actor: user.fullName,
                timestamp: 'Just now',
              },
              ...p.activities,
            ],
            aiWorkflow: {
              ...p.aiWorkflow,
              report,
              rev,
              updated: Date.now(),
            },
          };
        })
      );
    },
    [user.fullName]
  );

  const markConversationRead = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const markNotificationRead = useCallback((notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, unread: false } : n))
    );
  }, []);

  return (
    <ClientWorkspaceContext.Provider
      value={{
        user,
        isHydrated,
        updateProfile,
        projects,
        developers: DEMO_DEVELOPERS,
        conversations,
        notifications,
        isCreateModalOpen,
        openCreateModal: () => setIsCreateModalOpen(true),
        closeCreateModal: () => setIsCreateModalOpen(false),
        marketplaceQuery,
        setMarketplaceQuery,
        marketplaceFilters,
        updateMarketplaceFilters,
        resetMarketplaceFilters,
        marketplacePage,
        setMarketplacePage,
        marketplaceSkills,
        marketplaceLocations,
        setMarketplaceFacets,
        createProject,
        addAiProject,
        projectLoadError,
        saveAiAnswer,
        saveAiReport,
        saveProjectInputs,
        runMockAiAnalysis,
        answerClarification,
        approvePacket,
        sharePacketWithDeveloper,
        assignDeveloper,
        submitChangeRequest,
        updateChangeRequestStatus,
        sendMessage,
        startConversation,
        markConversationRead,
        markAllNotificationsRead,
        markNotificationRead,
      }}
    >
      {children}
    </ClientWorkspaceContext.Provider>
  );
}

export function useClientWorkspace() {
  const ctx = useContext(ClientWorkspaceContext);
  if (!ctx) {
    throw new Error('useClientWorkspace must be used inside ClientWorkspaceProvider');
  }
  return ctx;
}
