'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  applyReceiptPatch,
  createClientMessageId,
  formatChatTimestamp,
  mergeChatMessages,
  normalizeChatMessage,
  type ChatMessageRecord,
  type RawMessageRow,
} from '@/lib/chat/messages';
import {
  isNotificationAllowedForRole,
  playNotificationSound,
  registerNotificationAudioUnlock,
} from '@/lib/notifications/sound';
import { normalizeSafeHttpUrl, normalizeSkillsList } from '@/lib/validation/profile-validation';
import type { NotificationToastItem } from '@/components/notifications/NotificationToastStack';
import type {
  DevChangeRequest,
  DevChatMessage,
  DevConversation,
  DevEditableProfile,
  DevFileItem,
  DevNotification,
  DevProject,
  DevProjectRequest,
} from '@/types/developer-workspace';

export type ChatRealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

const EMPTY_DEV_PROFILE: DevEditableProfile = {
  fullName: 'Developer',
  email: '',
  avatarUrl: null,
  title: '',
  bio: '',
  location: '',
  phone: '',
  totalExperience: '',
  technicalSkills: { languages: [], frameworks: [], databases: [], tools: [] },
  professionalSkills: [],
  experience: [],
  portfolio: [],
  education: [],
  certifications: [],
  workTypes: [],
  availability: 'Available',
  pricingPreference: '',
  preferredDuration: '',
  githubUrl: '',
  linkedinUrl: '',
  portfolioUrl: '',
  isPreviewUser: false,
};

interface DeveloperWorkspaceContextValue {
  profile: DevEditableProfile;
  schemaReady: boolean;
  loading: boolean;
  realtimeStatus: ChatRealtimeStatus;
  messagesLoadingId: string | null;
  updateProfile: (patch: Partial<DevEditableProfile>) => Promise<{ ok: boolean; note: string }>;
  projects: DevProject[];
  requests: DevProjectRequest[];
  files: DevFileItem[];
  conversations: DevConversation[];
  notifications: DevNotification[];
  toasts: NotificationToastItem[];
  dismissToast: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  refreshWorkspace: () => Promise<void>;
  refreshConversations: () => Promise<void>;
  loadConversationMessages: (
    conversationId: string,
    opts?: { before?: string; after?: string; force?: boolean }
  ) => Promise<void>;
  acceptRequest: (requestId: string) => Promise<void>;
  declineRequest: (requestId: string) => Promise<void>;
  submitDeliverable: (
    projectId: string,
    deliverableId: string,
    attachmentName?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  respondToChangeRequest: (
    projectId: string,
    changeRequestId: string,
    status: DevChangeRequest['status'],
    response: string
  ) => Promise<{ ok: boolean; error?: string }>;
  uploadDeveloperFile: (
    file: File,
    projectId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteDeveloperFile: (fileId: string) => Promise<{ ok: boolean; error?: string }>;
  sendMessage: (
    conversationId: string,
    text: string,
    attachmentName?: string,
    existingClientMessageId?: string
  ) => Promise<void>;
  retryMessage: (conversationId: string, messageId: string) => Promise<void>;
  markConversationRead: (conversationId: string, messageIds?: string[]) => Promise<void>;
  acknowledgeDelivered: (conversationId: string, messageIds?: string[]) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const DeveloperWorkspaceContext = createContext<DeveloperWorkspaceContextValue | null>(null);

function formatShortTime(iso: string | null | undefined): string {
  return formatChatTimestamp(iso);
}

function toDevChatMessage(msg: ChatMessageRecord): DevChatMessage {
  return {
    id: msg.id,
    clientMessageId: msg.clientMessageId ?? null,
    senderId: msg.senderId,
    sender: msg.isMine ? 'developer' : 'client',
    isMine: msg.isMine,
    text: msg.text,
    timestamp: formatShortTime(msg.createdAt),
    createdAt: msg.createdAt,
    sentAt: msg.sentAt ?? msg.createdAt,
    deliveredAt: msg.deliveredAt ?? null,
    readAt: msg.readAt ?? null,
    attachmentName: msg.attachmentName,
    localStatus: msg.localStatus,
    errorMessage: msg.errorMessage,
  };
}

function toChatRecord(msg: DevChatMessage, conversationId: string): ChatMessageRecord {
  return {
    id: msg.id,
    conversationId,
    clientMessageId: msg.clientMessageId ?? null,
    senderId: msg.senderId ?? null,
    isMine: typeof msg.isMine === 'boolean' ? msg.isMine : msg.sender === 'developer',
    text: msg.text,
    attachmentName: msg.attachmentName,
    sentAt: msg.sentAt ?? msg.createdAt ?? null,
    deliveredAt: msg.deliveredAt ?? null,
    readAt: msg.readAt ?? null,
    createdAt: msg.createdAt ?? new Date().toISOString(),
    localStatus: msg.localStatus,
    errorMessage: msg.errorMessage,
  };
}

function sortConversations(list: DevConversation[]): DevConversation[] {
  return [...list].sort((a, b) => {
    const ta = Date.parse(a.lastTimestampIso || a.lastTimestamp) || 0;
    const tb = Date.parse(b.lastTimestampIso || b.lastTimestamp) || 0;
    return tb - ta;
  });
}

export function DeveloperWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<DevEditableProfile>(EMPTY_DEV_PROFILE);
  const [schemaReady, setSchemaReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<DevProject[]>([]);
  const [requests, setRequests] = useState<DevProjectRequest[]>([]);
  const [files, setFiles] = useState<DevFileItem[]>([]);
  const [conversations, setConversations] = useState<DevConversation[]>([]);
  const [notifications, setNotifications] = useState<DevNotification[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<ChatRealtimeStatus>('connecting');
  const [messagesLoadingId, setMessagesLoadingId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<NotificationToastItem[]>([]);

  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const recentToastAtRef = useRef<Map<string, number>>(new Map());
  const alertsInitializedRef = useRef(false);
  const refreshInFlightRef = useRef<Promise<void> | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((item: NotificationToastItem) => {
    setToasts((prev) => {
      if (prev.some((t) => t.id === item.id)) return prev;
      return [item, ...prev].slice(0, 4);
    });
  }, []);

  const shouldSuppressDuplicateToast = useCallback((bucketKey: string): boolean => {
    const now = Date.now();
    const last = recentToastAtRef.current.get(bucketKey) ?? 0;
    if (now - last < 3500) return true;
    recentToastAtRef.current.set(bucketKey, now);
    return false;
  }, []);

  useEffect(() => {
    return registerNotificationAudioUnlock();
  }, []);

  const conversationsRef = useRef<DevConversation[]>([]);
  const pendingDeliveredRef = useRef<Map<string, Set<string>>>(new Map());
  const deliveredTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hadConnectedRef = useRef(false);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const flushDeliveredAcks = useCallback(async () => {
    if (deliveredTimerRef.current) {
      clearTimeout(deliveredTimerRef.current);
      deliveredTimerRef.current = null;
    }
    const snapshot = Array.from(pendingDeliveredRef.current.entries());
    pendingDeliveredRef.current.clear();

    await Promise.all(
      snapshot.map(async ([convId, idSet]) => {
        const messageIds = Array.from(idSet);
        if (messageIds.length === 0) return;
        try {
          await fetch(`/api/conversations/${convId}/messages`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delivered', messageIds }),
          });
        } catch {
          // Will be retried on next reconnect/sync
        }
      })
    );
  }, []);

  const acknowledgeDelivered = useCallback(
    async (conversationId: string, messageIds?: string[]) => {
      if (!conversationId) return;
      if (!messageIds || messageIds.length === 0) {
        try {
          await fetch(`/api/conversations/${conversationId}/messages`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delivered' }),
          });
        } catch {
          // Non-fatal
        }
        return;
      }

      const existing = pendingDeliveredRef.current.get(conversationId) ?? new Set<string>();
      for (const id of messageIds) {
        if (!id.startsWith('tmp-')) existing.add(id);
      }
      pendingDeliveredRef.current.set(conversationId, existing);

      if (!deliveredTimerRef.current) {
        deliveredTimerRef.current = setTimeout(() => {
          void flushDeliveredAcks();
        }, 80);
      }
    },
    [flushDeliveredAcks]
  );

  useEffect(() => {
    return () => {
      if (deliveredTimerRef.current) clearTimeout(deliveredTimerRef.current);
    };
  }, []);

  const mergeIncomingConversationSummaries = useCallback(
    (rawList: Array<Record<string, unknown>>) => {
      setConversations((prev) => {
        const prevMap = new Map(prev.map((c) => [c.id, c]));
        const nextList: DevConversation[] = rawList.map((c) => {
          const id = String(c.id);
          const existing = prevMap.get(id);
          const lastTimestampIso = String(c.lastTimestamp ?? '');
          const undeliveredCount = Number(c.undeliveredCount ?? 0);

          if (undeliveredCount > 0) {
            void acknowledgeDelivered(id);
          }

          return {
            id,
            clientName: String(c.otherName ?? existing?.clientName ?? 'Client'),
            clientInitials: String(c.otherInitials ?? existing?.clientInitials ?? 'CL'),
            clientAvatarUrl: c.otherAvatarUrl ? String(c.otherAvatarUrl) : existing?.clientAvatarUrl ?? null,
            projectId: c.projectId ? String(c.projectId) : null,
            projectName: c.projectName ? String(c.projectName) : null,
            unreadCount: Number(c.unreadCount ?? 0),
            undeliveredCount,
            lastMessagePreview: String(
              c.lastMessagePreview ?? existing?.lastMessagePreview ?? ''
            ),
            lastTimestamp: formatShortTime(lastTimestampIso),
            lastTimestampIso,
            messagesLoaded: existing?.messagesLoaded ?? false,
            hasMore: existing?.hasMore ?? false,
            oldestCursor: existing?.oldestCursor ?? null,
            messages: existing?.messages ?? [],
          };
        });

        return sortConversations(nextList);
      });
    },
    [acknowledgeDelivered]
  );

  const refreshConversations = useCallback(async () => {
    try {
      const convRes = await fetch('/api/conversations', { cache: 'no-store' });
      const convJson = (await convRes.json().catch(() => ({}))) as {
        schemaReady?: boolean;
        conversations?: Array<Record<string, unknown>>;
      };
      if (convJson.schemaReady === false) {
        setSchemaReady(false);
        return;
      }
      if (Array.isArray(convJson.conversations)) {
        mergeIncomingConversationSummaries(convJson.conversations);
      }
    } catch {
      // Keep existing state intact on transient network failure
    }
  }, [mergeIncomingConversationSummaries]);

  const loadConversationMessages = useCallback(
    async (
      conversationId: string,
      opts?: { before?: string; after?: string; force?: boolean }
    ) => {
      if (!conversationId) return;
      const existing = conversationsRef.current.find((c) => c.id === conversationId);
      if (!opts?.before && !opts?.after && !opts?.force && existing?.messagesLoaded) {
        return;
      }

      if (!opts?.after) {
        setMessagesLoadingId(conversationId);
      }

      try {
        const params = new URLSearchParams({ limit: '50' });
        if (opts?.before) params.set('before', opts.before);
        if (opts?.after) params.set('after', opts.after);

        const res = await fetch(
          `/api/conversations/${conversationId}/messages?${params.toString()}`,
          { cache: 'no-store' }
        );
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          hasMore?: boolean;
          oldestCursor?: string | null;
          messages?: RawMessageRow[];
        };
        if (!res.ok || !payload.ok || !Array.isArray(payload.messages)) return;

        const normalized = payload.messages.map((m) =>
          normalizeChatMessage(m, authUserId)
        );

        // Acknowledge delivery for any incoming undelivered messages we just received
        const undeliveredIds = normalized
          .filter((m) => !m.isMine && !m.deliveredAt)
          .map((m) => m.id);
        if (undeliveredIds.length > 0) {
          void acknowledgeDelivered(conversationId, undeliveredIds);
        }

        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== conversationId) return c;
            const currentRecords = c.messages.map((m) => toChatRecord(m, c.id));
            const merged = mergeChatMessages(currentRecords, normalized).map(toDevChatMessage);
            const lastMsg = merged[merged.length - 1];

            return {
              ...c,
              messagesLoaded: true,
              hasMore: opts?.after ? c.hasMore : Boolean(payload.hasMore),
              oldestCursor: opts?.after
                ? c.oldestCursor
                : payload.oldestCursor ?? c.oldestCursor ?? null,
              lastMessagePreview: lastMsg?.text ?? c.lastMessagePreview,
              lastTimestampIso: lastMsg?.createdAt ?? c.lastTimestampIso,
              lastTimestamp: lastMsg ? formatShortTime(lastMsg.createdAt) : c.lastTimestamp,
              messages: merged,
            };
          })
        );
      } finally {
        setMessagesLoadingId((cur) => (cur === conversationId ? null : cur));
      }
    },
    [authUserId, acknowledgeDelivered]
  );

  const refreshWorkspace = useCallback(async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }
    const task = (async () => {
      setLoading(true);
      try {
        const [projRes, reqRes, fileRes, convRes, notifRes] = await Promise.all([
        fetch('/api/projects', { cache: 'no-store' }),
        fetch('/api/requests', { cache: 'no-store' }),
        fetch('/api/files', { cache: 'no-store' }),
        fetch('/api/conversations', { cache: 'no-store' }),
        fetch('/api/notifications', { cache: 'no-store' }),
      ]);

      const [projJson, reqJson, fileJson, convJson, notifJson] = await Promise.all([
        projRes.json().catch(() => ({})),
        reqRes.json().catch(() => ({})),
        fileRes.json().catch(() => ({})),
        convRes.json().catch(() => ({})),
        notifRes.json().catch(() => ({})),
      ]);

      const ready =
        projJson.schemaReady !== false &&
        reqJson.schemaReady !== false &&
        convJson.schemaReady !== false;
      setSchemaReady(ready);

      if (Array.isArray(projJson.projects)) {
        setProjects(
          projJson.projects.map((p: Record<string, unknown>) => ({
            id: String(p.id),
            title: String(p.name ?? 'Project'),
            clientId: p.client_id ? String(p.client_id) : null,
            clientName: String(p.clientName ?? 'Client'),
            clientEmail: '',
            clientInitials: String(p.clientName ?? 'C')
              .split(/\s+/)
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
            clientAvatarUrl: p.clientAvatarUrl ? String(p.clientAvatarUrl) : null,
            category: p.category ? String(p.category) : 'Project',
            conversationId: p.conversationId ? String(p.conversationId) : null,
            rawStatus: p.status ? String(p.status) : 'active',
            description: String(p.description ?? ''),
            status:
              p.status === 'completed'
                ? 'Completed'
                : p.status === 'on_hold'
                ? 'On Hold'
                : p.status === 'draft' || p.status === 'pending_approval' || p.status === 'awaiting_response'
                ? 'Pending'
                : 'Active',
            startDate: formatShortTime(String(p.created_at ?? '')),
            deadline: p.target_date ? String(p.target_date) : 'TBD',
            lastUpdated: formatShortTime(String(p.updated_at ?? '')),
            progress: typeof p.progress === 'number' ? p.progress : 0,
            budget: p.budget ? String(p.budget) : undefined,
            brief: {
              packetCode: `BR-${String(p.id).slice(0, 6).toUpperCase()}`,
              version: 1,
              status: 'Shared with Developer',
              overview: String(p.description ?? ''),
              objectives: [],
              functionalRequirements: [],
              nonFunctionalRequirements: [],
              technicalRequirements: [],
              scope: [],
              deliverables: [],
              constraints: [],
              assumptions: [],
              pendingDecisions: [],
            },
            deliverables: [],
            changeRequests: [],
          }))
        );
      }

      if (Array.isArray(reqJson.requests)) {
        setRequests(
          reqJson.requests.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            projectId: String(r.projectId),
            clientName: String(r.clientName ?? 'Client'),
            clientInitials: String(r.clientInitials ?? 'CL'),
            projectTitle: String(r.projectTitle ?? 'Project'),
            description: String(r.description ?? ''),
            requiredSkills: [],
            experienceLevel: 'Verified Brief',
            budgetRange: r.budgetRange ? String(r.budgetRange) : undefined,
            timeline: r.timeline ? String(r.timeline) : undefined,
            dateReceived: formatShortTime(String(r.dateReceived ?? '')),
            status:
              r.status === 'accepted' || r.status === 'declined' ? r.status : 'pending',
          }))
        );
      }

      if (Array.isArray(fileJson.files)) {
        setFiles(
          fileJson.files.map((f: Record<string, unknown>) => {
            const mime = String(f.mime_type ?? '');
            const type: DevFileItem['type'] = mime.includes('pdf')
              ? 'PDF'
              : mime.includes('word')
              ? 'DOCX'
              : mime.includes('image')
              ? 'IMAGE'
              : mime.includes('sheet') || mime.includes('excel')
              ? 'SPREADSHEET'
              : 'OTHER';
            const sizeBytes = Number(f.size_bytes ?? 0);
            const sizeLabel =
              sizeBytes >= 1024 * 1024
                ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
            return {
              id: String(f.id),
              name: String(f.file_name ?? 'File'),
              type,
              sizeLabel,
              projectId: String(f.project_id ?? ''),
              projectName: String(f.projectName ?? 'Project'),
              uploadedBy: String(f.uploadedByName ?? 'User'),
              origin: f.file_category === 'deliverable' ? 'developer' : 'client',
              uploadDate: formatShortTime(String(f.created_at ?? '')),
              url: String(f.downloadUrl ?? ''),
            };
          })
        );
      }

      if (Array.isArray(convJson.conversations)) {
        mergeIncomingConversationSummaries(
          convJson.conversations as Array<Record<string, unknown>>
        );
      }

      if (Array.isArray(notifJson.notifications)) {
        const mappedNotifs = notifJson.notifications.map((n: Record<string, unknown>) => ({
          id: String(n.id),
          title: String(n.title ?? ''),
          description: String(n.description ?? ''),
          timestamp: formatShortTime(String(n.createdAt ?? '')),
          unread: Boolean(n.unread),
          href: String(n.href ?? '/developer/dashboard'),
        }));
        if (!alertsInitializedRef.current) {
          for (const n of mappedNotifs) seenAlertIdsRef.current.add(n.id);
          alertsInitializedRef.current = true;
        }
        setNotifications(mappedNotifs);
      }
      if (Array.isArray(reqJson.requests)) {
        for (const r of reqJson.requests as Array<Record<string, unknown>>) {
          if (r.id) seenAlertIdsRef.current.add(`req:${String(r.id)}`);
        }
      }
    } catch {
      // Leave arrays empty rather than inventing fake records
    } finally {
      setLoading(false);
      refreshInFlightRef.current = null;
    }
    })();
    refreshInFlightRef.current = task;
    return task;
  }, [mergeIncomingConversationSummaries]);

  // Hydrate authenticated profile + live data on mount
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    let active = true;
    async function hydrate() {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await getBrowserWorkspaceUser(supabase);
        if (!user || !active) {
          setLoading(false);
          return;
        }
        setAuthUserId(user.id);

        const [{ data: base }, { data: devDetails }, { data: portfolioRows }] = await Promise.all([
          supabase
            .from('profiles')
            .select('full_name, email, avatar_url, bio, professional_title, location')
            .eq('user_id', user.id)
            .maybeSingle(),
          supabase
            .from('developer_profiles')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle(),
          supabase
            .from('portfolio_projects')
            .select('*')
            .eq('developer_id', user.id)
            .order('created_at', { ascending: false }),
        ]);

        if (!active) return;

        const rawTech = Array.isArray(devDetails?.technical_skills)
          ? (devDetails.technical_skills as Array<{ category?: string; skills?: string[]; name?: string } | string>)
          : [];

        const grouped = {
          languages: [] as string[],
          frameworks: [] as string[],
          databases: [] as string[],
          tools: [] as string[],
        };
        rawTech.forEach((item) => {
          if (typeof item === 'string') {
            grouped.tools.push(item);
          } else if (item && typeof item === 'object') {
            const cat = (item.category || '').toLowerCase();
            if (Array.isArray(item.skills)) {
              if (cat.includes('lang')) grouped.languages.push(...item.skills);
              else if (cat.includes('frame')) grouped.frameworks.push(...item.skills);
              else if (cat.includes('data')) grouped.databases.push(...item.skills);
              else grouped.tools.push(...item.skills);
            } else if (item.name) {
              grouped.tools.push(item.name);
            }
          }
        });

        const rawHistory: unknown[] = Array.isArray(devDetails?.work_history)
          ? devDetails.work_history
          : [];
        const hydratedExperience = rawHistory
          .filter((item: unknown): item is Record<string, unknown> =>
            Boolean(item && typeof item === 'object')
          )
          .map((item: Record<string, unknown>, idx: number) => ({
            id: typeof item.id === 'string' ? item.id : `exp-${idx}`,
            company: String(item.company ?? ''),
            role: String(item.role ?? ''),
            duration: String(item.duration ?? ''),
            responsibilities: String(item.responsibilities ?? item.description ?? ''),
          }));

        const hydratedPortfolio: DevEditableProfile['portfolio'] = (portfolioRows ?? []).map((p) => ({
          id: String(p.id),
          title: String(p.title ?? ''),
          description: String(p.short_description ?? p.overview ?? ''),
          technologies: Array.isArray(p.technologies) ? p.technologies : [],
          contribution: String(p.contribution ?? ''),
          liveUrl: p.live_url ? String(p.live_url) : undefined,
          githubUrl: p.github_url ? String(p.github_url) : undefined,
        }));

        const rawEducation: unknown[] = Array.isArray(devDetails?.education)
          ? devDetails.education
          : [];
        const hydratedEducation = rawEducation
          .filter((e: unknown): e is Record<string, unknown> =>
            Boolean(e && typeof e === 'object')
          )
          .map((e: Record<string, unknown>, idx: number) => ({
            id: typeof e.id === 'string' ? e.id : `edu-${idx}`,
            institution: String(e.institution ?? ''),
            degree: String(e.degree ?? ''),
            year: String(e.year ?? ''),
          }));

        setProfile({
          ...EMPTY_DEV_PROFILE,
          fullName:
            base?.full_name ||
            (user.user_metadata?.full_name as string | undefined) ||
            user.email?.split('@')[0] ||
            'Developer',
          email: base?.email || user.email || '',
          avatarUrl: base?.avatar_url || (user.user_metadata?.avatar_url as string | null) || null,
          title: devDetails?.headline || base?.professional_title || '',
          bio: devDetails?.about_bio || base?.bio || '',
          location: devDetails?.location || base?.location || '',
          totalExperience:
            typeof devDetails?.years_experience === 'number' && devDetails.years_experience > 0
              ? `${devDetails.years_experience} Years`
              : '',
          technicalSkills: grouped,
          professionalSkills: Array.isArray(devDetails?.professional_skills)
            ? devDetails.professional_skills
            : [],
          experience: hydratedExperience,
          portfolio: hydratedPortfolio,
          education: hydratedEducation,
          certifications: Array.isArray(devDetails?.certifications)
            ? devDetails.certifications
            : [],
          workTypes: Array.isArray(devDetails?.work_types) ? devDetails.work_types : [],
          availability: devDetails?.availability || 'Available',
          pricingPreference:
            Array.isArray(devDetails?.pricing_models) && devDetails.pricing_models[0]
              ? String(devDetails.pricing_models[0])
              : '',
          preferredDuration: devDetails?.preferred_project_duration || '',
          githubUrl: devDetails?.github_url || '',
          linkedinUrl: devDetails?.linkedin_url || '',
          portfolioUrl: devDetails?.portfolio_url || '',
          isPreviewUser: false,
        });

        await refreshWorkspace();
      } catch {
        setLoading(false);
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, [refreshWorkspace]);

  const refreshNotificationsOnly = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as {
        notifications?: Array<Record<string, unknown>>;
      };
      if (Array.isArray(json.notifications)) {
        setNotifications(
          json.notifications.map((n) => ({
            id: String(n.id),
            title: String(n.title ?? ''),
            description: String(n.description ?? ''),
            timestamp: formatShortTime(String(n.createdAt ?? '')),
            unread: Boolean(n.unread),
            href: String(n.href ?? '/developer/dashboard'),
          }))
        );
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const refreshRequestsOnly = useCallback(async () => {
    try {
      const reqRes = await fetch('/api/requests', { cache: 'no-store' });
      const reqJson = (await reqRes.json().catch(() => ({}))) as {
        requests?: Array<Record<string, unknown>>;
      };
      if (Array.isArray(reqJson.requests)) {
        setRequests(
          reqJson.requests.map((r) => ({
            id: String(r.id),
            projectId: String(r.projectId),
            clientName: String(r.clientName ?? 'Client'),
            clientInitials: String(r.clientInitials ?? 'CL'),
            projectTitle: String(r.projectTitle ?? 'Project'),
            description: String(r.description ?? ''),
            requiredSkills: [],
            experienceLevel: 'Verified Brief',
            budgetRange: r.budgetRange ? String(r.budgetRange) : undefined,
            timeline: r.timeline ? String(r.timeline) : undefined,
            dateReceived: formatShortTime(String(r.dateReceived ?? '')),
            status:
              r.status === 'accepted' || r.status === 'declined' ? r.status : 'pending',
          }))
        );
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const refreshProjectsOnly = useCallback(async () => {
    try {
      const projRes = await fetch('/api/projects', { cache: 'no-store' });
      const projJson = (await projRes.json().catch(() => ({}))) as {
        projects?: Array<Record<string, unknown>>;
      };
      if (Array.isArray(projJson.projects)) {
        setProjects(
          projJson.projects.map((p) => ({
            id: String(p.id),
            title: String(p.name ?? 'Project'),
            clientId: p.client_id ? String(p.client_id) : null,
            clientName: String(p.clientName ?? 'Client'),
            clientEmail: '',
            clientInitials: String(p.clientName ?? 'C')
              .split(/\s+/)
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
            clientAvatarUrl: p.clientAvatarUrl ? String(p.clientAvatarUrl) : null,
            category: p.category ? String(p.category) : 'Project',
            conversationId: p.conversationId ? String(p.conversationId) : null,
            rawStatus: p.status ? String(p.status) : 'active',
            description: String(p.description ?? ''),
            status:
              p.status === 'completed'
                ? 'Completed'
                : p.status === 'on_hold'
                ? 'On Hold'
                : p.status === 'draft' || p.status === 'pending_approval' || p.status === 'awaiting_response'
                ? 'Pending'
                : 'Active',
            startDate: formatShortTime(String(p.created_at ?? '')),
            deadline: p.target_date ? String(p.target_date) : 'TBD',
            lastUpdated: formatShortTime(String(p.updated_at ?? '')),
            progress: typeof p.progress === 'number' ? p.progress : 0,
            budget: p.budget ? String(p.budget) : undefined,
            brief: {
              packetCode: `BR-${String(p.id).slice(0, 6).toUpperCase()}`,
              version: 1,
              status: 'Shared with Developer',
              overview: String(p.description ?? ''),
              objectives: [],
              functionalRequirements: [],
              nonFunctionalRequirements: [],
              technicalRequirements: [],
              scope: [],
              deliverables: [],
              constraints: [],
              assumptions: [],
              pendingDecisions: [],
            },
            deliverables: [],
            changeRequests: [],
          }))
        );
      }
    } catch {
      // Non-fatal
    }
  }, []);

  // Real-time subscriptions: messages (INSERT + UPDATE), invitations, projects, & notifications
  useEffect(() => {
    if (!isSupabaseConfigured() || !authUserId || !schemaReady) return;
    const supabase = createSupabaseBrowserClient();

    const isViewingConv = (convId: string | null) => {
      if (typeof window === 'undefined' || typeof document === 'undefined') return false;
      if (document.visibilityState !== 'visible') return false;
      if (!window.location.pathname.startsWith('/developer/messages')) return false;
      if (!convId) return false;
      const param = new URLSearchParams(window.location.search).get('conversationId');
      return param === convId;
    };

    const channel = supabase
      .channel(`dev-live-${authUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as RawMessageRow;
          const convId = row.conversation_id;
          if (!convId) return;

          const normalized = normalizeChatMessage(row, authUserId);
          const known = conversationsRef.current.some((c) => c.id === convId);

          if (!known) {
            void refreshConversations();
            if (!normalized.isMine) {
              void acknowledgeDelivered(convId, [normalized.id]);
            }
          } else {
            if (!normalized.isMine) {
              void acknowledgeDelivered(convId, [normalized.id]);
            }

            setConversations((prev) => {
              const updated = prev.map((c) => {
                if (c.id !== convId) return c;
                const currentRecords = c.messages.map((m) => toChatRecord(m, c.id));
                const alreadyExists = currentRecords.some(
                  (m) =>
                    m.id === normalized.id ||
                    (Boolean(normalized.clientMessageId) &&
                      m.clientMessageId === normalized.clientMessageId)
                );
                const merged = mergeChatMessages(currentRecords, [normalized]).map(toDevChatMessage);
                const lastMsg = merged[merged.length - 1];

                return {
                  ...c,
                  lastMessagePreview: lastMsg?.text ?? normalized.text,
                  lastTimestampIso: normalized.createdAt,
                  lastTimestamp: formatShortTime(normalized.createdAt),
                  unreadCount:
                    !normalized.isMine && !alreadyExists ? c.unreadCount + 1 : c.unreadCount,
                  messages: merged,
                };
              });
              return sortConversations(updated);
            });
          }

          // Instant toast + sound for incoming client message (never sender's own message, never duplicate)
          if (!normalized.isMine && row.id) {
            const dedupeKey = `msg:${row.id}`;
            if (
              !seenAlertIdsRef.current.has(dedupeKey) &&
              !isViewingConv(convId) &&
              !shouldSuppressDuplicateToast(`msg-conv:${convId}`)
            ) {
              seenAlertIdsRef.current.add(dedupeKey);
              const conv = conversationsRef.current.find((c) => c.id === convId);
              const senderName = conv?.clientName || 'Client';
              const preview = normalized.text.slice(0, 72);
              pushToast({
                id: dedupeKey,
                type: 'new_message',
                title: 'New Message',
                description: `You have received a new message from ${senderName}: ${preview}`,
                href: `/developer/messages?conversationId=${encodeURIComponent(convId)}`,
                createdAt: Date.now(),
              });
              playNotificationSound(dedupeKey);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as RawMessageRow;
          const convId = row.conversation_id;
          if (!convId || !row.id) return;

          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== convId) return c;
              const prevRecords = c.messages.map((m) => toChatRecord(m, c.id));
              const updatedRecords = applyReceiptPatch(
                prevRecords,
                [row.id],
                {
                  deliveredAt: row.delivered_at ?? null,
                  readAt: row.read_at ?? null,
                }
              );
              if (updatedRecords === prevRecords) {
                return c;
              }
              return {
                ...c,
                messages: updatedRecords.map(toDevChatMessage),
              };
            })
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'project_invitations',
          filter: `developer_id=eq.${authUserId}`,
        },
        (payload) => {
          const row = payload.new as { id?: string; project_id?: string; status?: string };
          void refreshRequestsOnly();
          if (row.id && row.status === 'pending') {
            const key = `req:${row.id}`;
            if (
              !seenAlertIdsRef.current.has(key) &&
              !shouldSuppressDuplicateToast(`req-proj:${row.project_id ?? row.id}`)
            ) {
              seenAlertIdsRef.current.add(key);
              pushToast({
                id: key,
                type: 'project_request',
                title: 'New Project Request',
                description: 'A client has sent you a project invitation.',
                href: '/developer/requests',
                createdAt: Date.now(),
              });
              playNotificationSound(key);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'project_invitations',
          filter: `developer_id=eq.${authUserId}`,
        },
        (payload) => {
          const row = payload.new as { status?: string };
          void refreshRequestsOnly();
          if (row.status === 'accepted') {
            void refreshProjectsOnly();
            void refreshConversations();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'projects',
          filter: `assigned_developer_id=eq.${authUserId}`,
        },
        () => {
          void refreshProjectsOnly();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${authUserId}`,
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            notification_type?: string;
            title?: string;
            description?: string;
            href?: string;
            related_project_id?: string | null;
            related_conversation_id?: string | null;
            read_at?: string | null;
            created_at?: string;
          };
          void refreshNotificationsOnly();
          if (!row.id || !isNotificationAllowedForRole('developer', row.notification_type)) return;
          if (seenAlertIdsRef.current.has(row.id)) return;
          seenAlertIdsRef.current.add(row.id);

          const isMsg = row.notification_type === 'new_message';
          const bucket = isMsg
            ? `msg-conv:${row.related_conversation_id ?? row.id}`
            : `req-proj:${row.related_project_id ?? row.id}`;

          if (isMsg && isViewingConv(row.related_conversation_id ?? null)) return;
          if (shouldSuppressDuplicateToast(bucket)) return;

          pushToast({
            id: row.id,
            type: row.notification_type || 'general',
            title: row.title || (isMsg ? 'New Message' : 'New Project Request'),
            description: row.description || '',
            href: row.href || (isMsg ? '/developer/messages' : '/developer/requests'),
            createdAt: Date.now(),
          });
          playNotificationSound(`notif:${row.id}`);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected');
          if (hadConnectedRef.current) {
            void refreshConversations();
            void refreshRequestsOnly();
            void refreshProjectsOnly();
            for (const c of conversationsRef.current) {
              if (c.messagesLoaded) {
                void loadConversationMessages(c.id, { force: true });
              }
            }
          }
          hadConnectedRef.current = true;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('reconnecting');
        } else if (status === 'CLOSED') {
          setRealtimeStatus('offline');
        }
      });

    const handleOnline = () => {
      setRealtimeStatus('reconnecting');
      void refreshConversations();
      void refreshRequestsOnly();
      void refreshProjectsOnly();
      for (const c of conversationsRef.current) {
        if (c.messagesLoaded) {
          void loadConversationMessages(c.id, { force: true });
        }
      }
    };
    const handleOffline = () => setRealtimeStatus('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      supabase.removeChannel(channel);
    };
  }, [
    authUserId,
    schemaReady,
    acknowledgeDelivered,
    loadConversationMessages,
    pushToast,
    refreshConversations,
    refreshNotificationsOnly,
    refreshProjectsOnly,
    refreshRequestsOnly,
    shouldSuppressDuplicateToast,
  ]);

  const updateProfile = useCallback(
    async (patch: Partial<DevEditableProfile>) => {
      const previousProfile = profile;
      const next: DevEditableProfile = {
        ...profile,
        ...patch,
        technicalSkills: patch.technicalSkills
          ? {
              languages: normalizeSkillsList(patch.technicalSkills.languages),
              frameworks: normalizeSkillsList(patch.technicalSkills.frameworks),
              databases: normalizeSkillsList(patch.technicalSkills.databases),
              tools: normalizeSkillsList(patch.technicalSkills.tools),
            }
          : profile.technicalSkills,
        professionalSkills: patch.professionalSkills
          ? normalizeSkillsList(patch.professionalSkills)
          : profile.professionalSkills,
        workTypes: patch.workTypes ? normalizeSkillsList(patch.workTypes) : profile.workTypes,
        certifications: patch.certifications
          ? normalizeSkillsList(patch.certifications)
          : profile.certifications,
      };

      const urlChecks: Array<[string, string | undefined]> = [
        ['GitHub URL', next.githubUrl],
        ['LinkedIn URL', next.linkedinUrl],
        ['Portfolio URL', next.portfolioUrl],
      ];
      for (const [label, rawUrl] of urlChecks) {
        const checked = normalizeSafeHttpUrl(rawUrl);
        if (!checked.ok) {
          return { ok: false, note: `${label}: ${checked.error}` };
        }
      }
      if (patch.portfolio) {
        for (const item of next.portfolio) {
          const liveCheck = normalizeSafeHttpUrl(item.liveUrl);
          if (!liveCheck.ok) {
            return { ok: false, note: `Portfolio "${item.title || 'project'}" live URL: ${liveCheck.error}` };
          }
          const ghCheck = normalizeSafeHttpUrl(item.githubUrl);
          if (!ghCheck.ok) {
            return { ok: false, note: `Portfolio "${item.title || 'project'}" GitHub URL: ${ghCheck.error}` };
          }
        }
      }

      if (!isSupabaseConfigured()) {
        return { ok: false, note: 'Supabase is not configured.' };
      }

      try {
        const apiRes = await fetch('/api/developer/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: next.fullName.trim(),
            title: next.title.trim(),
            bio: next.bio.trim(),
            location: next.location.trim(),
            totalExperience: next.totalExperience.trim(),
            availability: next.availability,
            pricingPreference: next.pricingPreference.trim(),
            preferredDuration: next.preferredDuration.trim(),
            technicalSkills: next.technicalSkills,
            professionalSkills: next.professionalSkills,
            workTypes: next.workTypes,
            certifications: next.certifications,
            experience: next.experience,
            education: next.education,
            githubUrl: next.githubUrl?.trim() || null,
            linkedinUrl: next.linkedinUrl?.trim() || null,
            portfolioUrl: next.portfolioUrl?.trim() || null,
          }),
        });
        const apiPayload = (await apiRes.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          normalized?: {
            technicalSkills?: DevEditableProfile['technicalSkills'];
            professionalSkills?: string[];
            workTypes?: string[];
            certifications?: string[];
            githubUrl?: string | null;
            linkedinUrl?: string | null;
            portfolioUrl?: string | null;
          };
        };
        if (!apiRes.ok || !apiPayload.ok) {
          setProfile(previousProfile);
          return { ok: false, note: apiPayload.error || 'Could not save profile changes.' };
        }

        const mergedNext: DevEditableProfile = {
          ...next,
          ...(apiPayload.normalized?.technicalSkills
            ? { technicalSkills: apiPayload.normalized.technicalSkills }
            : {}),
          ...(apiPayload.normalized?.professionalSkills
            ? { professionalSkills: apiPayload.normalized.professionalSkills }
            : {}),
          ...(apiPayload.normalized?.workTypes ? { workTypes: apiPayload.normalized.workTypes } : {}),
          ...(apiPayload.normalized?.certifications
            ? { certifications: apiPayload.normalized.certifications }
            : {}),
          githubUrl: apiPayload.normalized?.githubUrl ?? '',
          linkedinUrl: apiPayload.normalized?.linkedinUrl ?? '',
          portfolioUrl: apiPayload.normalized?.portfolioUrl ?? '',
        };
        setProfile(mergedNext);

        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await getBrowserWorkspaceUser(supabase);
        if (!user) return { ok: false, note: 'Please sign in to save your portfolio.' };

        // Sync `public.portfolio_projects` (create new, update edited, delete removed)
        if (patch.portfolio !== undefined) {
          const prevIds = new Set(profile.portfolio.map((p) => p.id));
          const nextIds = new Set(next.portfolio.map((p) => p.id));
          const syncedPortfolio: DevEditableProfile['portfolio'] = [];

          // 1. Delete removed DB projects
          for (const oldId of prevIds) {
            if (!nextIds.has(oldId) && !oldId.startsWith('pf-')) {
              await supabase
                .from('portfolio_projects')
                .delete()
                .eq('id', oldId)
                .eq('developer_id', user.id);
            }
          }

          // 2. Insert new or update existing projects
          for (const item of next.portfolio) {
            const title = item.title.trim();
            if (!title) continue;
            const safeLive = normalizeSafeHttpUrl(item.liveUrl);
            const safeGh = normalizeSafeHttpUrl(item.githubUrl);
            const payload = {
              developer_id: user.id,
              title,
              short_description: item.description.trim(),
              overview: item.description.trim(),
              technologies: normalizeSkillsList(item.technologies),
              contribution: item.contribution.trim(),
              live_url: safeLive.ok ? safeLive.value : null,
              github_url: safeGh.ok ? safeGh.value : null,
              updated_at: new Date().toISOString(),
            };

            if (item.id.startsWith('pf-')) {
              const { data: inserted } = await supabase
                .from('portfolio_projects')
                .insert(payload)
                .select()
                .single();
              if (inserted) {
                syncedPortfolio.push({
                  id: String(inserted.id),
                  title: String(inserted.title),
                  description: String(inserted.short_description ?? ''),
                  technologies: Array.isArray(inserted.technologies) ? inserted.technologies : [],
                  contribution: String(inserted.contribution ?? ''),
                  liveUrl: inserted.live_url ? String(inserted.live_url) : undefined,
                  githubUrl: inserted.github_url ? String(inserted.github_url) : undefined,
                });
              }
            } else {
              const { data: updated } = await supabase
                .from('portfolio_projects')
                .update(payload)
                .eq('id', item.id)
                .eq('developer_id', user.id)
                .select()
                .single();
              if (updated) {
                syncedPortfolio.push({
                  id: String(updated.id),
                  title: String(updated.title),
                  description: String(updated.short_description ?? ''),
                  technologies: Array.isArray(updated.technologies) ? updated.technologies : [],
                  contribution: String(updated.contribution ?? ''),
                  liveUrl: updated.live_url ? String(updated.live_url) : undefined,
                  githubUrl: updated.github_url ? String(updated.github_url) : undefined,
                });
              } else {
                syncedPortfolio.push(item);
              }
            }
          }

          setProfile((cur) => ({ ...cur, portfolio: syncedPortfolio }));
        }

        return { ok: true, note: 'Profile and portfolio saved to Supabase.' };
      } catch (err) {
        setProfile(previousProfile);
        return {
          ok: false,
          note: err instanceof Error ? err.message : 'Unable to save profile.',
        };
      }
    },
    [profile]
  );

  const acceptRequest = useCallback(
    async (requestId: string) => {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept' }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || 'Unable to accept project request.');
      }
      await refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const declineRequest = useCallback(
    async (requestId: string) => {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'decline' }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || 'Unable to decline project request.');
      }
      await refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const submitDeliverable = useCallback(
    async (projectId: string, deliverableId: string, attachmentName?: string) => {
      const previous = projects;
      setProjects((prev) =>
        prev.map((p) =>
          p.id !== projectId
            ? p
            : {
                ...p,
                deliverables: p.deliverables.map((d) =>
                  d.id === deliverableId
                    ? { ...d, submissionStatus: 'Submitted', clientReviewStatus: 'In Review' }
                    : d
                ),
              }
        )
      );
      try {
        const res = await fetch('/api/deliverables', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: deliverableId,
            action: 'submit',
            fileName: attachmentName,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setProjects(previous);
          return { ok: false, error: payload.error || 'Could not submit deliverable.' };
        }
        await refreshWorkspace();
        return { ok: true };
      } catch (err) {
        setProjects(previous);
        return { ok: false, error: err instanceof Error ? err.message : 'Could not submit deliverable.' };
      }
    },
    [projects, refreshWorkspace]
  );

  const respondToChangeRequest = useCallback(
    async (
      projectId: string,
      changeRequestId: string,
      status: DevChangeRequest['status'],
      response: string
    ) => {
      const previous = projects;
      const dbStatus = status.toLowerCase().replace(/\s+/g, '_');
      setProjects((prev) =>
        prev.map((p) =>
          p.id !== projectId
            ? p
            : {
                ...p,
                changeRequests: p.changeRequests.map((c) =>
                  c.id === changeRequestId ? { ...c, status, developerResponse: response } : c
                ),
              }
        )
      );
      try {
        const res = await fetch('/api/change-requests', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: changeRequestId, status: dbStatus, response }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setProjects(previous);
          return { ok: false, error: payload.error || 'Could not update change request.' };
        }
        await refreshWorkspace();
        return { ok: true };
      } catch (err) {
        setProjects(previous);
        return { ok: false, error: err instanceof Error ? err.message : 'Could not update change request.' };
      }
    },
    [projects, refreshWorkspace]
  );

  const uploadDeveloperFile = useCallback(
    async (file: File, projectId: string) => {
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('projectId', projectId);
        formData.append('category', 'deliverable');
        const res = await fetch('/api/files', { method: 'POST', body: formData });
        const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !payload.ok) {
          return { ok: false, error: payload.error || 'File upload failed.' };
        }
        await refreshWorkspace();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'File upload failed.' };
      }
    },
    [refreshWorkspace]
  );

  const deleteDeveloperFile = useCallback(
    async (fileId: string) => {
      const previous = files;
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
      try {
        const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' });
        const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !payload.ok) {
          setFiles(previous);
          return { ok: false, error: payload.error || 'Could not delete file.' };
        }
        return { ok: true };
      } catch (err) {
        setFiles(previous);
        return { ok: false, error: err instanceof Error ? err.message : 'Could not delete file.' };
      }
    },
    [files]
  );

  const sendMessage = useCallback(
    async (
      conversationId: string,
      text: string,
      attachmentName?: string,
      existingClientMessageId?: string
    ) => {
      const trimmed = text.trim();
      if (!trimmed && !attachmentName) return;

      const bodyText = trimmed || `Shared file: ${attachmentName}`;
      const clientMessageId = existingClientMessageId || createClientMessageId();
      const tempId = existingClientMessageId ? `tmp-${clientMessageId}` : `tmp-${clientMessageId}`;
      const nowIso = new Date().toISOString();

      const optimistic: ChatMessageRecord = {
        id: tempId,
        conversationId,
        clientMessageId,
        senderId: authUserId,
        isMine: true,
        text: bodyText,
        attachmentName,
        sentAt: null,
        deliveredAt: null,
        readAt: null,
        createdAt: nowIso,
        localStatus: 'sending',
      };

      // 1. Update UI immediately (optimistic rendering)
      setConversations((prev) =>
        sortConversations(
          prev.map((c) => {
            if (c.id !== conversationId) return c;
            const merged = mergeChatMessages(
              c.messages.map((m) => toChatRecord(m, c.id)),
              [optimistic]
            ).map(toDevChatMessage);
            return {
              ...c,
              lastMessagePreview: bodyText,
              lastTimestampIso: nowIso,
              lastTimestamp: formatShortTime(nowIso),
              messagesLoaded: true,
              messages: merged,
            };
          })
        )
      );

      // 2. Persist asynchronously without reloading the workspace
      try {
        const res = await fetch(`/api/conversations/${conversationId}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: trimmed,
            clientMessageId,
            attachmentName: attachmentName ?? null,
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          message?: RawMessageRow;
          error?: string;
        };

        if (!res.ok || !payload.ok || !payload.message) {
          throw new Error(payload.error || 'Unable to send message.');
        }

        const persisted = normalizeChatMessage(payload.message, authUserId);
        if (!persisted.clientMessageId) {
          persisted.clientMessageId = clientMessageId;
        }

        setConversations((prev) =>
          sortConversations(
            prev.map((c) => {
              if (c.id !== conversationId) return c;
              const merged = mergeChatMessages(
                c.messages.map((m) => toChatRecord(m, c.id)),
                [persisted]
              ).map(toDevChatMessage);
              const lastMsg = merged[merged.length - 1];
              return {
                ...c,
                lastMessagePreview: lastMsg?.text ?? persisted.text,
                lastTimestampIso: lastMsg?.createdAt ?? persisted.createdAt,
                lastTimestamp: formatShortTime(lastMsg?.createdAt ?? persisted.createdAt),
                messages: merged,
              };
            })
          )
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Unable to send message.';
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== conversationId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.clientMessageId === clientMessageId || m.id === tempId
                  ? { ...m, localStatus: 'failed' as const, errorMessage: errMsg }
                  : m
              ),
            };
          })
        );
      }
    },
    [authUserId]
  );

  const retryMessage = useCallback(
    async (conversationId: string, messageId: string) => {
      const conv = conversationsRef.current.find((c) => c.id === conversationId);
      const target = conv?.messages.find(
        (m) => m.id === messageId || m.clientMessageId === messageId
      );
      if (!target) return;
      const textToSend = target.attachmentName && target.text.startsWith('Shared file: ')
        ? ''
        : target.text;
      await sendMessage(
        conversationId,
        textToSend,
        target.attachmentName,
        target.clientMessageId ?? undefined
      );
    },
    [sendMessage]
  );

  const markConversationRead = useCallback(async (conversationId: string, messageIds?: string[]) => {
    const nowIso = new Date().toISOString();
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const targetIds =
          messageIds && messageIds.length > 0
            ? messageIds
            : c.messages.filter((m) => m.sender !== 'developer' && !m.readAt).map((m) => m.id);
        const updatedRecords =
          targetIds.length > 0
            ? applyReceiptPatch(
                c.messages.map((m) => toChatRecord(m, c.id)),
                targetIds,
                { readAt: nowIso, deliveredAt: nowIso }
              )
            : c.messages.map((m) => toChatRecord(m, c.id));
        const remainingUnread =
          messageIds && messageIds.length > 0
            ? Math.max(0, c.unreadCount - messageIds.length)
            : 0;
        return {
          ...c,
          unreadCount: remainingUnread,
          messages: updatedRecords.map(toDevChatMessage),
        };
      })
    );

    await fetch(`/api/conversations/${conversationId}/messages`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        messageIds && messageIds.length > 0
          ? { action: 'read', messageIds }
          : { action: 'read' }
      ),
    }).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  }, []);

  return (
    <DeveloperWorkspaceContext.Provider
      value={{
        profile,
        schemaReady,
        loading,
        realtimeStatus,
        messagesLoadingId,
        updateProfile,
        projects,
        requests,
        files,
        conversations,
        notifications,
        toasts,
        dismissToast,
        searchQuery,
        setSearchQuery,
        refreshWorkspace,
        refreshConversations,
        loadConversationMessages,
        acceptRequest,
        declineRequest,
        submitDeliverable,
        respondToChangeRequest,
        uploadDeveloperFile,
        deleteDeveloperFile,
        sendMessage,
        retryMessage,
        markConversationRead,
        acknowledgeDelivered,
        markAllNotificationsRead,
        markNotificationRead,
      }}
    >
      {children}
    </DeveloperWorkspaceContext.Provider>
  );
}

export function useDeveloperWorkspace() {
  const ctx = useContext(DeveloperWorkspaceContext);
  if (!ctx) {
    throw new Error('useDeveloperWorkspace must be used inside DeveloperWorkspaceProvider');
  }
  return ctx;
}
