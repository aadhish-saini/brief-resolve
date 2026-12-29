'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FolderKanban,
  Github,
  Globe,
  Info,
  Linkedin,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import {
  getPreviewDeveloperProfile,
  type FullDeveloperProfile,
  type PortfolioProjectItem,
  type TechnicalSkillGroup,
  type WorkHistoryEntry,
} from '@/data/developer-profiles';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import { SkeletonBlock } from '@/components/ui/LoadingPrimitives';

const SAVED_KEY = 'briefresolve_saved_developers_v1';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RemoteProjectOption {
  id: string;
  name: string;
}

export default function DeveloperProfilePage() {
  const params = useParams<{ developerId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const developerId = params.developerId;
  const { projects } = useClientWorkspace();
  const preselectedProjectId = searchParams.get('project') || '';

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<FullDeveloperProfile | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Invite modal state (creates a pending invitation; never auto-assigns without acceptance)
  const [inviteOpen, setInviteOpen] = useState(false);
  const [remoteProjects, setRemoteProjects] = useState<RemoteProjectOption[]>([]);
  const [remoteProjectsLoading, setRemoteProjectsLoading] = useState(false);
  const [remoteProjectsLoaded, setRemoteProjectsLoaded] = useState(false);
  const [inviteProjectId, setInviteProjectId] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Load real Supabase projects (with valid UUIDs) for live developer invitations
  async function fetchRemoteProjects() {
    if (!isSupabaseConfigured()) return [];
    setRemoteProjectsLoading(true);
    try {
      const res = await fetch('/api/projects', { cache: 'no-store' });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        projects?: Array<{ id?: string; name?: string }>;
      };
      if (!res.ok || !payload.ok || !Array.isArray(payload.projects)) {
        return [];
      }
      const valid = payload.projects
        .filter((p): p is { id: string; name: string } =>
          Boolean(p.id && UUID_REGEX.test(p.id))
        )
        .map((p) => ({ id: p.id, name: p.name || 'Untitled Project' }));
      setRemoteProjects(valid);
      setRemoteProjectsLoaded(true);
      return valid;
    } catch {
      return [];
    } finally {
      setRemoteProjectsLoading(false);
    }
  }

  useEffect(() => {
    void fetchRemoteProjects();
  }, []);

  useEffect(() => {
    if (preselectedProjectId && UUID_REGEX.test(preselectedProjectId) && !inviteProjectId) {
      setInviteProjectId(preselectedProjectId);
    }
  }, [preselectedProjectId, inviteProjectId]);

  const isLiveMode = isSupabaseConfigured() && Boolean(profile) && !profile?.isPreviewData;
  const localOnlyProjects = projects.filter((p) => !UUID_REGEX.test(p.id));
  const localUuidProjects = projects
    .filter((p) => UUID_REGEX.test(p.id))
    .map((p) => ({ id: p.id, name: p.name }));
  const selectableProjects = isLiveMode
    ? remoteProjects.length > 0
      ? remoteProjects
      : localUuidProjects
    : projects.map((p) => ({ id: p.id, name: p.name }));

  // Detailed Portfolio modal + screenshot gallery carousel
  const [activeProject, setActiveProject] = useState<PortfolioProjectItem | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);

  // Load dynamic profile + portfolio via /api/developers/[developerId] (single server call,
  // normalized technical_skills & work_history, zero mock fallback for real UUIDs) and keep
  // it synchronized in real time when the developer updates their profile or portfolio.
  useEffect(() => {
    let cancelled = false;
    let isFirst = true;

    async function load() {
      if (isFirst) setLoading(true);
      isFirst = false;

      if (isSupabaseConfigured() && !developerId.startsWith('preview-')) {
        try {
          const res = await fetch(`/api/developers/${encodeURIComponent(developerId)}`, {
            cache: 'no-store',
          });
          const payload = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            developer?: {
              id: string;
              name: string;
              initials: string;
              avatarUrl: string | null;
              headline: string;
              location: string;
              aboutBio: string;
              yearsExperience: number;
              completedProjects: number | null;
              availability: 'Available' | 'Busy' | 'Not Available';
              workTypes: string[];
              pricingModels: string[];
              hourlyRateMin: number | null;
              hourlyRateMax: number | null;
              preferredDuration: string | null;
              preferredSize: string | null;
              preferredTechnologies: string[];
              preferredCommunication: string | null;
              timezone: string | null;
              portfolioUrl: string | null;
              githubUrl: string | null;
              linkedinUrl: string | null;
              technicalSkills: TechnicalSkillGroup[];
              professionalSkills: string[];
              workHistory: WorkHistoryEntry[];
              portfolio: Array<{
                id: string;
                title: string;
                category?: string;
                short_description?: string;
                overview?: string;
                problem_solved?: string;
                technical_implementation?: string;
                contribution?: string;
                technologies?: string[];
                cover_image_url?: string | null;
                screenshots?: string[];
                live_url?: string | null;
                github_url?: string | null;
              }>;
            };
          };

          if (cancelled) return;

          if (res.ok && payload.ok && payload.developer) {
            const d = payload.developer;
            setProfile({
              id: d.id,
              name: d.name,
              initials: d.initials,
              headline: d.headline,
              location: d.location,
              yearsExperience: d.yearsExperience,
              completedProjects: d.completedProjects,
              rating: null,
              reviews: null,
              availability: d.availability,
              avatarUrl: d.avatarUrl,
              accentBg: '#cfe0fb',
              portfolioUrl: d.portfolioUrl,
              githubUrl: d.githubUrl,
              linkedinUrl: d.linkedinUrl,
              aboutBio: d.aboutBio,
              technicalSkillGroups: Array.isArray(d.technicalSkills) ? d.technicalSkills : [],
              professionalSkills: Array.isArray(d.professionalSkills) ? d.professionalSkills : [],
              workHistory: Array.isArray(d.workHistory) ? d.workHistory : [],
              portfolioProjects: (Array.isArray(d.portfolio) ? d.portfolio : []).map((p) => ({
                id: p.id,
                title: p.title,
                category: p.category || '',
                shortDescription: p.short_description || p.overview || '',
                overview: p.overview || p.short_description || '',
                problemSolved: p.problem_solved || '',
                technicalImplementation: p.technical_implementation || '',
                contribution: p.contribution || '',
                technologies: Array.isArray(p.technologies) ? p.technologies : [],
                coverImageUrl: p.cover_image_url ?? null,
                screenshots: Array.isArray(p.screenshots) ? p.screenshots : [],
                liveUrl: p.live_url ?? null,
                githubUrl: p.github_url ?? null,
              })),
              workTypes: Array.isArray(d.workTypes) ? d.workTypes : [],
              pricingModels: Array.isArray(d.pricingModels) ? d.pricingModels : [],
              hourlyMin: d.hourlyRateMin !== null ? Number(d.hourlyRateMin) : null,
              hourlyMax: d.hourlyRateMax !== null ? Number(d.hourlyRateMax) : null,
              preferredDuration: d.preferredDuration,
              preferredSize: d.preferredSize,
              preferredTechnologies: Array.isArray(d.preferredTechnologies)
                ? d.preferredTechnologies
                : [],
              preferredCommunication: d.preferredCommunication,
              timezone: d.timezone,
              isPreviewData: false,
            });
            setLoading(false);
            return;
          }

          if (res.status === 404 || res.status === 403) {
            setProfile(null);
            setLoading(false);
            return;
          }
        } catch {
          // Fall through cleanly
        }
      }

      if (!cancelled) {
        setProfile(developerId.startsWith('preview-') ? getPreviewDeveloperProfile(developerId) : null);
        setLoading(false);
      }
    }

    load();

    const onFocus = () => load();
    window.addEventListener('focus', onFocus);

    let cleanupRealtime = () => {};
    if (isSupabaseConfigured() && !developerId.startsWith('preview-')) {
      const supabase = createSupabaseBrowserClient();
      const channel = supabase
        .channel(`dev-profile-live-${developerId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'profiles', filter: `user_id=eq.${developerId}` },
          () => load()
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'developer_profiles',
            filter: `user_id=eq.${developerId}`,
          },
          () => load()
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'portfolio_projects',
            filter: `developer_id=eq.${developerId}`,
          },
          () => load()
        )
        .subscribe();

      cleanupRealtime = () => {
        supabase.removeChannel(channel);
      };
    }

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      cleanupRealtime();
    };
  }, [developerId]);

  // Load saved bookmark status from Supabase (with local fallback for preview mode)
  useEffect(() => {
    let active = true;
    async function checkSaved() {
      try {
        const raw = window.localStorage.getItem(SAVED_KEY);
        const ids: string[] = raw ? JSON.parse(raw) : [];
        if (active) setIsSaved(ids.includes(developerId));
      } catch {
        // Ignore storage error
      }

      if (!isSupabaseConfigured() || developerId.startsWith('preview-')) return;
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await getBrowserWorkspaceUser(supabase);
        if (!user) return;
        const { data } = await supabase
          .from('saved_developers')
          .select('developer_id')
          .eq('client_id', user.id)
          .eq('developer_id', developerId)
          .maybeSingle();
        if (active && data) setIsSaved(true);
      } catch {
        // Table not yet created
      }
    }
    checkSaved();
    return () => {
      active = false;
    };
  }, [developerId]);

  async function toggleSaveDeveloper() {
    const next = !isSaved;
    setIsSaved(next);

    try {
      const raw = window.localStorage.getItem(SAVED_KEY);
      const ids: string[] = raw ? JSON.parse(raw) : [];
      const updated = next
        ? Array.from(new Set([...ids, developerId]))
        : ids.filter((id) => id !== developerId);
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage error
    }

    if (!isSupabaseConfigured() || developerId.startsWith('preview-')) return;
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await getBrowserWorkspaceUser(supabase);
      if (!user) return;
      if (next) {
        await supabase
          .from('saved_developers')
          .upsert({ client_id: user.id, developer_id: developerId });
      } else {
        await supabase
          .from('saved_developers')
          .delete()
          .eq('client_id', user.id)
          .eq('developer_id', developerId);
      }
    } catch {
      // Ignore until migration is executed
    }
  }

  async function handleSendInvitation(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !inviteProjectId) return;
    setInviteSending(true);
    setInviteFeedback(null);

    if (isSupabaseConfigured() && !profile.isPreviewData) {
      if (!UUID_REGEX.test(inviteProjectId)) {
        setInviteSending(false);
        setInviteFeedback({
          tone: 'err',
          text: 'This project is stored locally only and does not have a valid Supabase UUID. Create a new project saved to Supabase before sending an invitation.',
        });
        return;
      }

      if (!UUID_REGEX.test(profile.id)) {
        setInviteSending(false);
        setInviteFeedback({
          tone: 'err',
          text: 'This developer account does not have a valid Supabase user ID.',
        });
        return;
      }

      try {
        const res = await fetch('/api/requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: inviteProjectId,
            developerId: profile.id,
            message: inviteMessage.trim(),
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };

        setInviteSending(false);
        if (!res.ok || !payload.ok) {
          setInviteFeedback({
            tone: 'err',
            text: `Could not send invitation: ${payload.error || 'Request failed.'}`,
          });
          return;
        }
        setInviteFeedback({
          tone: 'ok',
          text: 'Invitation sent (status: Pending developer acceptance).',
        });
        setInviteMessage('');
        return;
      } catch (err) {
        setInviteSending(false);
        setInviteFeedback({
          tone: 'err',
          text: err instanceof Error ? err.message : 'Unable to send invitation right now.',
        });
        return;
      }
    }

    setInviteSending(false);
    setInviteFeedback({
      tone: 'ok',
      text: 'Preview invitation recorded locally (status: Pending). Run backend/supabase/schema.sql to persist invitations.',
    });
    setInviteMessage('');
  }

  async function handleStartChat() {
    if (!profile || startingChat) return;
    setChatError(null);
    setStartingChat(true);

    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: profile.id,
          projectId: null, // General conversation between client and developer
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        conversation?: { id?: string };
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.conversation?.id) {
        setChatError(payload.error || 'Could not start chat with this developer.');
        setStartingChat(false);
        return;
      }

      const conversationId = payload.conversation.id;
      router.push(`/client/messages?conversationId=${encodeURIComponent(conversationId)}`);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Network error while starting conversation.'
      );
      setStartingChat(false);
    }
  }

  function scrollToPortfolio() {
    document.getElementById('portfolio-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading developer profile"
        className="h-full min-h-0 overflow-hidden flex flex-col gap-4 max-w-[1220px] mx-auto w-full"
      >
        <SkeletonBlock className="h-4 w-36 bg-[#e8f1fb]" />
        <div className="dev-box p-6 space-y-5">
          <div className="flex flex-col sm:flex-row items-start gap-4">
            <SkeletonBlock className="w-20 h-20 sm:w-24 sm:h-24 rounded-full shrink-0" />
            <div className="flex-1 space-y-2.5 w-full max-w-md pt-1">
              <SkeletonBlock className="h-7 w-2/3" />
              <SkeletonBlock className="h-4 w-1/2 bg-[#e8f1fb]" />
              <SkeletonBlock className="h-3.5 w-3/4 bg-[#e8f1fb]" />
            </div>
          </div>
          <div className="pt-4 border-t border-[#dbe8f6] space-y-2">
            <SkeletonBlock className="h-3.5 w-full bg-[#e8f1fb]" />
            <SkeletonBlock className="h-3.5 w-5/6 bg-[#e8f1fb]" />
          </div>
        </div>
        <div className="dev-box p-6 space-y-3">
          <SkeletonBlock className="h-5 w-48" />
          <div className="flex flex-wrap gap-2">
            <SkeletonBlock className="h-7 w-24 rounded-full bg-[#e1eefe]" />
            <SkeletonBlock className="h-7 w-20 rounded-full bg-[#e1eefe]" />
            <SkeletonBlock className="h-7 w-28 rounded-full bg-[#e1eefe]" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="h-full dev-box grid place-items-center p-10 text-center">
        <div>
          <h1 className="text-[20px] font-bold text-[#172B4D]">Developer profile not found</h1>
          <p className="mt-1.5 text-[14px] text-[#475467]">
            This profile may be private or no longer available.
          </p>
          <Link
            href="/client/dashboard"
            className="mt-5 inline-flex items-center gap-1.5 h-10 px-4 dev-btn dev-blue text-[13.5px] font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Developers
          </Link>
        </div>
      </div>
    );
  }

  const gallery =
    activeProject && activeProject.screenshots.length > 0
      ? activeProject.screenshots
      : activeProject?.coverImageUrl
        ? [activeProject.coverImageUrl]
        : [];

  return (
    <div className="h-full min-h-0 overflow-y-auto overflow-x-hidden dev-scroll pr-0.5 sm:pr-1">
      <div className="w-full max-w-[1220px] mx-auto flex flex-col gap-4 xl:gap-5 pb-6">
        {/* Top Back Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/client/dashboard"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#172B4D] hover:text-[#2563EB] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Developers
          </Link>

          {profile.isPreviewData && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e1eefe] border border-[#bcd6fb] text-[#1457e6] px-3 py-0.5 text-[11.5px] font-medium">
              <Info className="w-3.5 h-3.5" />
              Development preview profile
            </span>
          )}
        </div>

        {/* PROFILE HEADER CARD */}
        <section className="dev-box p-4 sm:p-6 xl:p-7 flex flex-col gap-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="flex flex-col sm:flex-row items-start gap-4 min-w-0">
              <div className="relative shrink-0">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-white shadow-sm"
                  />
                ) : (
                  <span
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-full grid place-items-center text-[26px] font-bold text-[#172B4D] border-2 border-white shadow-sm"
                    style={{ backgroundColor: profile.accentBg }}
                  >
                    {profile.initials}
                  </span>
                )}
                <span
                  className="absolute right-1 bottom-1 w-4 h-4 rounded-full border-2 border-white"
                  style={{
                    backgroundColor:
                      profile.availability === 'Available'
                        ? '#22C55E'
                        : profile.availability === 'Busy'
                          ? '#F59E0B'
                          : '#94A3B8',
                  }}
                />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-[24px] sm:text-[28px] font-bold text-[#172B4D] leading-tight break-words">
                    {profile.name}
                  </h1>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                    style={{
                      backgroundColor:
                        profile.availability === 'Available' ? '#e6f9ed' : '#fef3c7',
                      color: profile.availability === 'Available' ? '#15803d' : '#b54708',
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          profile.availability === 'Available' ? '#22C55E' : '#F59E0B',
                      }}
                    />
                    {profile.availability}
                  </span>
                </div>

                <p className="mt-1 text-[15px] font-medium text-[#2563EB]">{profile.headline}</p>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#475467]">
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5" />
                    {profile.yearsExperience} {profile.yearsExperience === 1 ? 'Year' : 'Years'} Experience
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {profile.location}
                  </span>
                </div>

                {/* External Links (only rendered when actually provided) */}
                {(profile.portfolioUrl || profile.githubUrl || profile.linkedinUrl) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {profile.portfolioUrl && (
                      <a
                        href={profile.portfolioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] dev-soft text-[12.5px] font-medium"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        Portfolio
                      </a>
                    )}
                    {profile.githubUrl && (
                      <a
                        href={profile.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] dev-soft text-[12.5px] font-medium"
                      >
                        <Github className="w-3.5 h-3.5" />
                        GitHub
                      </a>
                    )}
                    {profile.linkedinUrl && (
                      <a
                        href={profile.linkedinUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] dev-soft text-[12.5px] font-medium"
                      >
                        <Linkedin className="w-3.5 h-3.5" />
                        LinkedIn
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Client Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleSaveDeveloper}
                aria-pressed={isSaved}
                className={`dev-btn h-10 px-3.5 text-[13px] font-medium inline-flex items-center gap-1.5 ${
                  isSaved ? 'bg-[#e6f9ed] text-[#15803d] border border-[#22C55E]/40' : 'dev-soft'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                {isSaved ? 'Saved' : 'Save Developer'}
              </button>
              <button
                type="button"
                disabled={startingChat}
                onClick={handleStartChat}
                className="dev-btn dev-soft h-10 px-4 text-[13px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {startingChat ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Starting Chat...
                  </>
                ) : (
                  <>
                    <MessageSquare className="w-4 h-4" />
                    Start Chat
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setInviteFeedback(null);
                  setInviteOpen(true);
                  const initialList = isLiveMode
                    ? remoteProjects.length > 0
                      ? remoteProjects
                      : localUuidProjects
                    : projects;
                  setInviteProjectId(initialList[0]?.id ?? '');
                  if (isLiveMode) {
                    void fetchRemoteProjects().then((loaded) => {
                      if (loaded.length > 0) {
                        setInviteProjectId((cur) =>
                          loaded.some((p) => p.id === cur) ? cur : loaded[0].id
                        );
                      }
                    });
                  }
                }}
                className="dev-btn dev-blue h-10 px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                Invite to Project
              </button>
            </div>
          </div>

          {/* Inline Chat Error (if Start Chat API fails) */}
          {chatError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#f5c2c7] bg-[#fdf0f2] px-3.5 py-2.5 text-[13px] text-[#b42318]"
            >
              {chatError}
            </div>
          )}

          {/* About Me / Bio */}
          <div className="pt-4 border-t border-[#dbe8f6] grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8">
              <h2 className="text-[13px] uppercase tracking-[0.04em] text-[#667085] mb-1.5">
                About Me
              </h2>
              <p className="text-[14px] leading-relaxed text-[#344054]">
                {profile.aboutBio || 'No bio provided yet.'}
              </p>
              <button
                type="button"
                onClick={scrollToPortfolio}
                className="mt-3 text-[13px] font-medium text-[#2563EB] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                View Portfolio &amp; Work Samples →
              </button>
            </div>

            {/* Summary Metrics */}
            <div className="lg:col-span-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              <div className="rounded-[12px] bg-[#eef6fe] border border-[#dbe8f6] p-3">
                <span className="block text-[11.5px] text-[#667085]">Experience</span>
                <span className="text-[20px] font-bold text-[#172B4D]">
                  {profile.yearsExperience} yrs
                </span>
              </div>
              <div className="rounded-[12px] bg-[#eef6fe] border border-[#dbe8f6] p-3">
                <span className="block text-[11.5px] text-[#667085]">Completed</span>
                <span className="text-[20px] font-bold text-[#172B4D]">
                  {profile.completedProjects ?? '—'}
                </span>
              </div>
              {profile.rating !== null && (
                <div className="rounded-[12px] bg-[#eef6fe] border border-[#dbe8f6] p-3 col-span-2 sm:col-span-1 lg:col-span-2">
                  <span className="block text-[11.5px] text-[#667085]">
                    {profile.isPreviewData ? 'Preview Rating' : 'Verified Rating'}
                  </span>
                  <span className="text-[18px] font-bold text-[#172B4D] inline-flex items-center gap-1">
                    {profile.rating}
                    <Star className="w-4 h-4 fill-[#fdb022] text-[#fdb022]" />
                    <span className="text-[12.5px] font-normal text-[#475467]">
                      ({profile.reviews ?? 0} reviews)
                    </span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 01. TECHNICAL EXPERTISE */}
        <section className="dev-box p-5 sm:p-6">
          <h2 className="text-[18px] font-bold text-[#172B4D] mb-4">
            <span className="text-[#2563EB] mr-2">01.</span>{' '}Technical Expertise
          </h2>

          {profile.technicalSkillGroups.length === 0 ? (
            <p className="text-[13.5px] text-[#667085] italic">
              No technical skills have been added by this developer yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profile.technicalSkillGroups.map((group) => (
                <div
                  key={group.category}
                  className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4"
                >
                  <h3 className="text-[13px] font-semibold text-[#172B4D] mb-2.5">
                    {group.category}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {group.skills.map((skill) => (
                      <span
                        key={skill.name}
                        className="dev-soft rounded-full px-3 py-1 text-[12.5px] font-medium text-[#1457e6]"
                      >
                        {skill.name}
                        {skill.level && (
                          <span className="ml-1.5 text-[11px] opacity-80">· {skill.level}</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 02. PROFESSIONAL SKILLS */}
        <section className="dev-box p-5 sm:p-6">
          <h2 className="text-[18px] font-bold text-[#172B4D] mb-3">
            <span className="text-[#2563EB] mr-2">02.</span>{' '}Professional Skills
          </h2>
          {profile.professionalSkills.length === 0 ? (
            <p className="text-[13.5px] text-[#667085] italic">
              No developer-submitted professional skills listed yet (arbitrary proficiency scores are never invented).
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {profile.professionalSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-[10px] border border-[#14B8A6]/40 bg-[#f0fdfa] text-[#0f766e] px-3 py-1.5 text-[13px] font-medium"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* 03. EXPERIENCE */}
        <section className="dev-box p-5 sm:p-6">
          <h2 className="text-[18px] font-bold text-[#172B4D] mb-3">
            <span className="text-[#2563EB] mr-2">03.</span>{' '}Experience
          </h2>

          <div className="flex flex-wrap gap-4 text-[13.5px] text-[#344054] mb-4">
            <span>
              Total Experience:{' '}
              <strong className="text-[#172B4D]">{profile.yearsExperience} years</strong>
            </span>
            <span>
              Completed Projects:{' '}
              <strong className="text-[#172B4D]">
                {profile.completedProjects ?? 'Not specified'}
              </strong>
            </span>
          </div>

          {profile.workHistory.length === 0 ? (
            <p className="text-[13.5px] text-[#667085] italic">
              No employment history or previous client entries uploaded yet.
            </p>
          ) : (
            <ol className="relative border-l border-[#bcd6fb] ml-2 space-y-4">
              {profile.workHistory.map((item, idx) => (
                <li key={idx} className="pl-5 relative">
                  <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-4 ring-[#f4f9fe]" />
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <h3 className="text-[14.5px] font-bold text-[#172B4D]">
                      {item.role} · {item.company}
                    </h3>
                    <span className="text-[12px] text-[#667085]">{item.duration}</span>
                  </div>
                  <p className="mt-1 text-[13.5px] text-[#475467] leading-relaxed">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* 04. PORTFOLIO & WORK SAMPLES */}
        <section id="portfolio-section" className="dev-box p-5 sm:p-6 scroll-mt-4">
          <h2 className="text-[18px] font-bold text-[#172B4D] mb-4">
            <span className="text-[#2563EB] mr-2">04.</span>{' '}Portfolio &amp; Work Samples
          </h2>

          {profile.portfolioProjects.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#bcd6fb] bg-[#f8fbff] p-8 text-center">
              <FolderKanban className="w-7 h-7 text-[#667085] mx-auto mb-2" />
              <p className="text-[14.5px] font-semibold text-[#172B4D]">
                No portfolio projects uploaded yet
              </p>
              <p className="mt-1 text-[13px] text-[#475467]">
                BriefResolve displays only actual developer-uploaded work samples and screenshots — never stock images or fake demos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {profile.portfolioProjects.map((proj) => (
                <article
                  key={proj.id}
                  onClick={() => {
                    setActiveProject(proj);
                    setSlideIdx(0);
                  }}
                  className="dev-card overflow-hidden flex flex-col cursor-pointer"
                >
                  <div className="aspect-[16/10] w-full bg-[#e1eefe] overflow-hidden grid place-items-center">
                    {proj.coverImageUrl ? (
                      <img
                        src={proj.coverImageUrl}
                        alt={proj.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FolderKanban className="w-8 h-8 text-[#2563EB]/50" />
                    )}
                  </div>
                  <div className="p-4 flex flex-col gap-2 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#2563EB]">
                        {proj.category || 'Project'}
                      </span>
                    </div>
                    <h3 className="text-[15.5px] font-bold text-[#172B4D]">{proj.title}</h3>
                    <p className="text-[13px] text-[#475467] line-clamp-2">
                      {proj.shortDescription}
                    </p>
                    {proj.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-auto pt-2">
                        {proj.technologies.slice(0, 4).map((t) => (
                          <span
                            key={t}
                            className="dev-soft rounded-full px-2.5 py-0.5 text-[11px] text-[#1457e6]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 05. AVAILABILITY & WORK PREFERENCES */}
        <section className="dev-box p-5 sm:p-6">
          <h2 className="text-[18px] font-bold text-[#172B4D] mb-4">
            <span className="text-[#2563EB] mr-2">05.</span>{' '}Availability &amp; Work Preferences
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-[13.5px]">
            {[
              { label: 'Availability', value: profile.availability },
              {
                label: 'Work Type',
                value: profile.workTypes.length ? profile.workTypes.join(', ') : 'Not specified',
              },
              {
                label: 'Pricing Model',
                value: profile.pricingModels.length
                  ? profile.pricingModels.join(', ')
                  : 'Not specified',
              },
              {
                label: 'Hourly Rate',
                value:
                  profile.hourlyMin !== null && profile.hourlyMax !== null
                    ? `$${profile.hourlyMin} – $${profile.hourlyMax} /hr`
                    : 'Not specified',
              },
              {
                label: 'Preferred Project Duration',
                value: profile.preferredDuration || 'Not specified',
              },
              {
                label: 'Preferred Project Size',
                value: profile.preferredSize || 'Not specified',
              },
              {
                label: 'Communication Method',
                value: profile.preferredCommunication || 'Not specified',
              },
              { label: 'Working Hours / Timezone', value: profile.timezone || 'Not specified' },
              {
                label: 'Preferred Technologies',
                value: profile.preferredTechnologies.length
                  ? profile.preferredTechnologies.join(', ')
                  : 'Not specified',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-3.5"
              >
                <span className="block text-[11.5px] text-[#667085] mb-0.5">{item.label}</span>
                <span className="font-semibold text-[#172B4D] break-words">{item.value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* INVITE TO PROJECT MODAL (creates pending invitation, never auto-assigns) */}
      {inviteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setInviteOpen(false)}
          className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#0b2545]/35 backdrop-blur-[3px]"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[460px] dev-modal p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-[18px] font-bold text-[#172B4D]">
                  Invite {profile.name}
                </h2>
                <p className="text-[13px] text-[#475467] mt-0.5">
                  Send a project invitation for developer review and acceptance.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close invitation modal"
                onClick={() => setInviteOpen(false)}
                className="dev-btn w-8 h-8 grid place-items-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendInvitation} className="flex flex-col gap-3.5">
              <div>
                <label className="block text-[12.5px] font-medium text-[#172B4D] mb-1">
                  Select Project
                </label>
                <select
                  value={inviteProjectId}
                  onChange={(e) => setInviteProjectId(e.target.value)}
                  className="w-full dev-select"
                  disabled={remoteProjectsLoading && selectableProjects.length === 0}
                  required
                >
                  {selectableProjects.length === 0 ? (
                    <option value="">
                      {remoteProjectsLoading
                        ? 'Loading projects...'
                        : 'No synced Supabase projects yet'}
                    </option>
                  ) : (
                    selectableProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))
                  )}
                  {isLiveMode &&
                    localOnlyProjects.map((p) => (
                      <option key={p.id} value={p.id} disabled>
                        {p.name} (local only — not synced)
                      </option>
                    ))}
                </select>
                {isLiveMode &&
                  remoteProjectsLoaded &&
                  selectableProjects.length === 0 &&
                  localOnlyProjects.length > 0 && (
                    <p className="mt-1.5 text-[12px] text-[#b54708]">
                      Your existing project(s) were saved locally without a Supabase UUID. Create a
                      project after applying the database schema to send live invitations.
                    </p>
                  )}
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#172B4D] mb-1">
                  Invitation Message
                </label>
                <textarea
                  rows={3}
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  placeholder="Share project scope highlights, target timeline, and why they're a good fit..."
                  className="w-full dev-input !h-auto py-2.5 px-3 text-[13.5px]"
                />
              </div>

              {inviteFeedback && (
                <p
                  role={inviteFeedback.tone === 'err' ? 'alert' : 'status'}
                  className={`rounded-[10px] border px-3 py-2 text-[12.5px] flex items-center gap-2 ${
                    inviteFeedback.tone === 'ok'
                      ? 'bg-[#e6f9ed] border-[#22C55E]/40 text-[#15803d]'
                      : 'bg-[#fdf0f2] border-[#f5c2c7] text-[#b42318]'
                  }`}
                >
                  {inviteFeedback.tone === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{inviteFeedback.text}</span>
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="dev-btn dev-soft h-9 px-4 text-[13px] font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={
                    inviteSending ||
                    selectableProjects.length === 0 ||
                    !inviteProjectId
                  }
                  className="dev-btn dev-blue h-9 px-4 text-[13px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {inviteSending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PORTFOLIO PROJECT DETAIL MODAL + IMAGE CAROUSEL */}
      {activeProject && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveProject(null)}
          className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#0b2545]/45 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[760px] max-h-[calc(100dvh-2rem)] overflow-y-auto dev-scroll dev-modal p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11.5px] font-semibold uppercase tracking-wide text-[#2563EB]">
                  {activeProject.category}
                </span>
                <h2 className="text-[20px] font-bold text-[#172B4D]">{activeProject.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close project preview"
                onClick={() => setActiveProject(null)}
                className="dev-btn w-8 h-8 grid place-items-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {gallery.length > 0 && (
              <div className="relative rounded-[12px] overflow-hidden bg-[#eef6fe] border border-[#dbe8f6]">
                <div className="aspect-[16/9] w-full flex items-center justify-center bg-[#0b2545]/5">
                  <img
                    src={gallery[slideIdx]}
                    alt={`${activeProject.title} screenshot ${slideIdx + 1}`}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIdx((i) => (i - 1 + gallery.length) % gallery.length)
                      }
                      aria-label="Previous screenshot"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 grid place-items-center shadow cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((i) => (i + 1) % gallery.length)}
                      aria-label="Next screenshot"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 grid place-items-center shadow cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="space-y-3 text-[13.5px] text-[#344054] leading-relaxed">
              {activeProject.overview && (
                <div>
                  <h3 className="font-semibold text-[#172B4D]">Overview</h3>
                  <p>{activeProject.overview}</p>
                </div>
              )}
              {activeProject.problemSolved && (
                <div>
                  <h3 className="font-semibold text-[#172B4D]">Problem Solved</h3>
                  <p>{activeProject.problemSolved}</p>
                </div>
              )}
              {activeProject.technicalImplementation && (
                <div>
                  <h3 className="font-semibold text-[#172B4D]">Technical Implementation</h3>
                  <p>{activeProject.technicalImplementation}</p>
                </div>
              )}
              {activeProject.contribution && (
                <div>
                  <h3 className="font-semibold text-[#172B4D]">Developer Contribution</h3>
                  <p>{activeProject.contribution}</p>
                </div>
              )}
            </div>

            {activeProject.technologies.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {activeProject.technologies.map((tech) => (
                  <span key={tech} className="dev-soft rounded-full px-3 py-1 text-[12px]">
                    {tech}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[#dbe8f6] flex flex-wrap gap-2.5">
              {activeProject.liveUrl && (
                <a
                  href={activeProject.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="dev-btn dev-blue h-9 px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Live Demo
                </a>
              )}
              {activeProject.githubUrl && (
                <a
                  href={activeProject.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="dev-btn dev-soft h-9 px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  <Github className="w-3.5 h-3.5" />
                  Source Code
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
