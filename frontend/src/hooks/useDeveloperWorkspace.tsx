'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import type {
  DevChangeRequest,
  DevConversation,
  DevEditableProfile,
  DevFileItem,
  DevNotification,
  DevProject,
  DevProjectRequest,
} from '@/types/developer-workspace';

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
  updateProfile: (patch: Partial<DevEditableProfile>) => Promise<{ ok: boolean; note: string }>;
  projects: DevProject[];
  requests: DevProjectRequest[];
  files: DevFileItem[];
  conversations: DevConversation[];
  notifications: DevNotification[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  refreshWorkspace: () => Promise<void>;
  acceptRequest: (requestId: string) => Promise<void>;
  declineRequest: (requestId: string) => Promise<void>;
  submitDeliverable: (projectId: string, deliverableId: string, attachmentName?: string) => void;
  respondToChangeRequest: (
    projectId: string,
    changeRequestId: string,
    status: DevChangeRequest['status'],
    response: string
  ) => void;
  addDeveloperFile: (file: Omit<DevFileItem, 'id' | 'uploadDate' | 'origin' | 'uploadedBy'>) => void;
  sendMessage: (conversationId: string, text: string, attachmentName?: string) => Promise<void>;
  markConversationRead: (conversationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const DeveloperWorkspaceContext = createContext<DeveloperWorkspaceContextValue | null>(null);

function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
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

  const refreshWorkspace = useCallback(async () => {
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
            clientName: String(p.clientName ?? 'Client'),
            clientEmail: '',
            clientInitials: String(p.clientName ?? 'C')
              .split(/\s+/)
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
            description: String(p.description ?? ''),
            status:
              p.status === 'completed'
                ? 'Completed'
                : p.status === 'on_hold'
                ? 'On Hold'
                : p.status === 'draft' || p.status === 'pending_approval'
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
        setConversations(
          convJson.conversations.map((c: Record<string, unknown>) => ({
            id: String(c.id),
            clientName: String(c.otherName ?? 'Client'),
            clientInitials: String(c.otherInitials ?? 'CL'),
            projectId: c.projectId ? String(c.projectId) : null,
            projectName: c.projectName ? String(c.projectName) : null,
            unreadCount: Number(c.unreadCount ?? 0),
            lastTimestamp: formatShortTime(String(c.lastTimestamp ?? '')),
            messages: Array.isArray(c.messages)
              ? c.messages.map((m: Record<string, unknown>) => ({
                  id: String(m.id),
                  sender: m.isMine ? 'developer' : 'client',
                  text: String(m.text ?? ''),
                  timestamp: formatShortTime(String(m.createdAt ?? '')),
                  attachmentName: m.attachmentName ? String(m.attachmentName) : undefined,
                }))
              : [],
          }))
        );
      }

      if (Array.isArray(notifJson.notifications)) {
        setNotifications(
          notifJson.notifications.map((n: Record<string, unknown>) => ({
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
      // Leave arrays empty rather than inventing fake records
    } finally {
      setLoading(false);
    }
  }, []);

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

  // Real-time subscriptions for incoming messages & notifications
  useEffect(() => {
    if (!isSupabaseConfigured() || !authUserId || !schemaReady) return;
    const supabase = createSupabaseBrowserClient();

    const channel = supabase
      .channel(`dev-live-${authUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => {
          refreshWorkspace();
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
        () => {
          refreshWorkspace();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authUserId, schemaReady, refreshWorkspace]);

  const updateProfile = useCallback(
    async (patch: Partial<DevEditableProfile>) => {
      const next = { ...profile, ...patch };
      setProfile(next);

      if (!isSupabaseConfigured()) {
        return { ok: false, note: 'Supabase is not configured.' };
      }

      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await getBrowserWorkspaceUser(supabase);
        if (!user) return { ok: false, note: 'Please sign in to save your profile.' };

        const techJson = [
          { category: 'Languages', skills: next.technicalSkills.languages },
          { category: 'Frameworks', skills: next.technicalSkills.frameworks },
          { category: 'Databases', skills: next.technicalSkills.databases },
          { category: 'Tools', skills: next.technicalSkills.tools },
        ].filter((g) => g.skills.length > 0);

        const yearsMatch = next.totalExperience.match(/\d+/);
        const yearsNum = yearsMatch ? parseInt(yearsMatch[0], 10) : 0;

        const workHistoryJson = next.experience.map((e) => ({
          id: e.id,
          company: e.company.trim(),
          role: e.role.trim(),
          duration: e.duration.trim(),
          responsibilities: e.responsibilities.trim(),
          description: e.responsibilities.trim(),
        }));

        await supabase
          .from('profiles')
          .update({
            full_name: next.fullName,
            bio: next.bio,
            professional_title: next.title,
            location: next.location,
            profile_completed: Boolean(
              next.title.trim() && next.bio.trim() && techJson.length > 0
            ),
          })
          .eq('user_id', user.id);

        const { error: devErr } = await supabase.from('developer_profiles').upsert({
          user_id: user.id,
          headline: next.title,
          location: next.location,
          years_experience: yearsNum,
          availability: next.availability,
          about_bio: next.bio,
          portfolio_url: next.portfolioUrl || null,
          github_url: next.githubUrl || null,
          linkedin_url: next.linkedinUrl || null,
          technical_skills: techJson,
          professional_skills: next.professionalSkills,
          work_history: workHistoryJson,
          education: next.education,
          certifications: next.certifications,
          pricing_models: next.pricingPreference.trim() ? [next.pricingPreference.trim()] : [],
          work_types: next.workTypes,
          preferred_project_duration: next.preferredDuration || null,
          is_public: true,
          updated_at: new Date().toISOString(),
        });

        if (devErr) {
          return {
            ok: false,
            note: `Profile saved locally only (${devErr.message}).`,
          };
        }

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
            const payload = {
              developer_id: user.id,
              title,
              short_description: item.description.trim(),
              overview: item.description.trim(),
              technologies: item.technologies,
              contribution: item.contribution.trim(),
              live_url: item.liveUrl?.trim() || null,
              github_url: item.githubUrl?.trim() || null,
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
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not accept the invitation.');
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
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not decline the invitation.');
      await refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const submitDeliverable = useCallback(
    (projectId: string, deliverableId: string, attachmentName?: string) => {
      fetch('/api/deliverables', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: deliverableId,
          action: 'submit',
          fileName: attachmentName,
        }),
      }).then(() => refreshWorkspace());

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
    },
    [refreshWorkspace]
  );

  const respondToChangeRequest = useCallback(
    (
      projectId: string,
      changeRequestId: string,
      status: DevChangeRequest['status'],
      response: string
    ) => {
      const dbStatus = status.toLowerCase().replace(/\s+/g, '_');
      fetch('/api/change-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: changeRequestId, status: dbStatus, response }),
      }).then(() => refreshWorkspace());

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
    },
    [refreshWorkspace]
  );

  const addDeveloperFile = useCallback(
    (file: Omit<DevFileItem, 'id' | 'uploadDate' | 'origin' | 'uploadedBy'>) => {
      setFiles((prev) => [
        {
          ...file,
          id: `file-${Date.now()}`,
          origin: 'developer',
          uploadedBy: profile.fullName,
          uploadDate: 'Just now',
        },
        ...prev,
      ]);
    },
    [profile.fullName]
  );

  const sendMessage = useCallback(
    async (conversationId: string, text: string, attachmentName?: string) => {
      const trimmed = text.trim();
      if (!trimmed && !attachmentName) return;

      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, attachmentName }),
      });

      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || 'Unable to send message.');
      }

      await refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const markConversationRead = useCallback(async (conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c))
    );
    await fetch(`/api/conversations/${conversationId}/messages`, {
      method: 'PATCH',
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
        updateProfile,
        projects,
        requests,
        files,
        conversations,
        notifications,
        searchQuery,
        setSearchQuery,
        refreshWorkspace,
        acceptRequest,
        declineRequest,
        submitDeliverable,
        respondToChangeRequest,
        addDeveloperFile,
        sendMessage,
        markConversationRead,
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
