'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  ChevronRight,
  FolderKanban,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
  UserCheck,
} from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CardGridSkeleton } from '@/components/ui/LoadingPrimitives';

interface DisplayProject {
  id: string;
  name: string;
  description: string;
  category: string;
  statusLabel: string;
  progress: number;
  targetDate: string | null;
  lastUpdated: string;
  assignedDeveloperId: string | null;
  assignedDeveloperName: string | null;
  developerAvatarUrl: string | null;
  conversationId: string | null;
}

const STATUS_TABS = [
  'All Projects',
  'Draft',
  'In Clarification',
  'Awaiting Response',
  'Ready for Development',
  'Active',
  'In Progress',
  'Under Review',
  'Completed',
  'On Hold',
] as const;

function mapDbStatus(status: string): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'in_clarification':
      return 'In Clarification';
    case 'pending_approval':
      return 'Pending Approval';
    case 'open_for_selection':
      return 'Open for Selection';
    case 'request_sent':
      return 'Request Sent';
    case 'awaiting_response':
      return 'Awaiting Response';
    case 'ready_for_development':
      return 'Ready for Development';
    case 'active':
      return 'Active';
    case 'in_progress':
      return 'In Progress';
    case 'under_review':
      return 'Under Review';
    case 'completed':
      return 'Completed';
    case 'on_hold':
      return 'On Hold';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return String(iso);
  }
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function ClientProjectsPage() {
  const { projects: localProjects, openCreateModal, projectLoadError } = useClientWorkspace();
  const [liveProjects, setLiveProjects] = useState<DisplayProject[] | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured());
  const [userId, setUserId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]>('All Projects');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent');

  const fetchLiveProjects = useCallback(async (silent = false) => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/projects', { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        schemaReady?: boolean;
        projects?: Array<Record<string, unknown>>;
      };

      if (!res.ok || !json.ok || json.schemaReady === false || !Array.isArray(json.projects)) {
        setLiveProjects(null);
        return;
      }

      setLiveProjects(
        json.projects.map((p) => ({
          id: String(p.id),
          name: String(p.name ?? 'Untitled Project'),
          description: String(p.description ?? ''),
          category: String(p.category ?? 'Web Application'),
          statusLabel: mapDbStatus(String(p.status ?? 'draft')),
          progress: typeof p.progress === 'number' ? p.progress : 0,
          targetDate: p.target_date ? formatDate(String(p.target_date)) : null,
          lastUpdated: formatDate(String(p.updated_at ?? p.created_at ?? '')),
          assignedDeveloperId: p.assigned_developer_id ? String(p.assigned_developer_id) : null,
          assignedDeveloperName: p.developerName ? String(p.developerName) : null,
          developerAvatarUrl: p.developerAvatarUrl ? String(p.developerAvatarUrl) : null,
          conversationId: p.conversationId ? String(p.conversationId) : null,
        }))
      );
    } catch {
      // Preserve last fetched list on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    let active = true;
    const supabase = createSupabaseBrowserClient();
    getBrowserWorkspaceUser(supabase).then(({ data }) => {
      if (active && data.user) setUserId(data.user.id);
    });
    void fetchLiveProjects();
    return () => {
      active = false;
    };
  }, [fetchLiveProjects, localProjects]);

  // Live Supabase Realtime sync so developer acceptance & status changes reflect immediately
  useEffect(() => {
    if (!isSupabaseConfigured() || !userId) return;
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`client-projects-live-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'projects', filter: `client_id=eq.${userId}` },
        () => {
          void fetchLiveProjects(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchLiveProjects]);

  const displayProjects: DisplayProject[] = useMemo(() => {
    if (liveProjects !== null) return liveProjects;
    // Fallback only when Supabase schema is not configured
    return localProjects.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      category: p.category,
      statusLabel: p.status,
      progress: p.progress,
      targetDate: p.targetDate ?? null,
      lastUpdated: p.lastUpdated,
      assignedDeveloperId: p.assignedDeveloperId,
      assignedDeveloperName: p.assignedDeveloperName,
      developerAvatarUrl: null,
      conversationId: null,
    }));
  }, [liveProjects, localProjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = displayProjects.filter((p) => {
      const matchesStatus = statusFilter === 'All Projects' || p.statusLabel === statusFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.assignedDeveloperName?.toLowerCase().includes(q) ?? false);
      return matchesStatus && matchesQuery;
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [displayProjects, search, statusFilter, sortBy]);

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-[16px] overflow-hidden">
      {/* Header Panel (pinned) */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[13px] text-[#7b8a96] tracking-[0.02em]">CLIENT WORKSPACE</span>
          <h1 className="mt-0.5 text-[24px] leading-tight font-semibold text-[#171d22]">
            My Projects
          </h1>
          <p className="mt-1 text-[14.5px] text-[#4b5a66]">
            Manage and track all your projects and assigned developers in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
        <Link href="/client/integrations" className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700">BriefResolve API</Link>
        <button
          type="button"
          onClick={openCreateModal}
          className="self-start sm:self-auto h-10 px-4 br-dash-primary-btn text-[13.5px] font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          Create Project
        </button>
        </div>
      </div>

      {projectLoadError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{projectLoadError}</p>}

      {/* Toolbar */}
      <div className="shrink-0 br-dash-panel p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-[380px]">
          <Search className="w-4 h-4 text-[#4b5a66] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full h-10 pl-9 pr-3 br-dash-input text-[13.5px]"
          />
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'name')}
            aria-label="Sort projects"
            className="h-10 br-dash-input px-3 text-[13px] font-medium"
          >
            <option value="recent">Sort: Recently updated</option>
            <option value="name">Sort: Project name</option>
          </select>

          <div className="inline-flex rounded-[10px] border border-[#a9cbe0] bg-[#e8f4fc] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card view"
              className={`h-8.5 px-2.5 rounded-[8px] grid place-items-center transition-colors cursor-pointer ${
                viewMode === 'cards' ? 'bg-[#0a73ff] text-white' : 'text-[#4b5a66]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`h-8.5 px-2.5 rounded-[8px] grid place-items-center transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-[#0a73ff] text-white' : 'text-[#4b5a66]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="shrink-0 flex items-center gap-2 overflow-x-auto br-dash-scroll pb-1">
        {STATUS_TABS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3.5 py-1.5 rounded-[8px] text-[13px] border whitespace-nowrap transition-all cursor-pointer ${
              statusFilter === status
                ? 'bg-[#0a73ff] border-[#0a73ff] text-white font-medium'
                : 'bg-[#e6f3fc] border-[#a9cbe0] text-[#4b5a66] hover:border-[#0a73ff] hover:text-[#171d22]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Project Display — Horizontal Glassmorphism Cards */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden br-dash-scroll pr-1">
        {loading && displayProjects.length === 0 ? (
          <CardGridSkeleton
            count={4}
            className="flex flex-col gap-3.5 pb-3"
          />
        ) : filtered.length === 0 ? (
          <div className="br-dash-panel border border-dashed border-[#a9cbe0] p-12 text-center">
            <FolderKanban className="w-8 h-8 text-[#7b8a96] mx-auto mb-2" />
            <p className="text-[15px] font-semibold text-[#171d22]">
              {displayProjects.length === 0 ? 'No projects yet' : 'No projects match your filters'}
            </p>
            <p className="text-[13.5px] text-[#4b5a66] mt-1">
              {displayProjects.length === 0
                ? 'Click "Create Project" to turn your first client request into a structured brief.'
                : <>Try clearing your search or selecting &ldquo;All Projects&rdquo;.</>}
            </p>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="flex flex-col gap-3 pb-3">
            {filtered.map((project) => (
              <article
                key={project.id}
                className="br-glass-project-card px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center gap-3.5 sm:gap-4 lg:gap-5"
              >
                {/* Left: Title, Status, Category & Description */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/client/projects/${encodeURIComponent(project.id)}`}
                      className="text-[16px] font-semibold br-glass-title hover:text-[#2563EB] transition-colors break-words sm:truncate"
                    >
                      {project.name}
                    </Link>
                    <StatusBadge label={project.statusLabel} />
                    {project.category && (
                      <span className="br-glass-chip rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap">
                        {project.category}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed br-glass-muted line-clamp-2">
                    {project.description || 'No project description provided yet.'}
                  </p>
                </div>

                {/* Middle: Assigned Developer & Dates */}
                <div className="flex flex-wrap lg:flex-nowrap items-center gap-3.5 sm:gap-4 lg:gap-6 lg:border-l br-glass-divider lg:pl-5 shrink-0 text-[12.5px]">
                  <div className="min-w-0 sm:min-w-[150px]">
                    <span className="block text-[11px] uppercase tracking-[0.03em] br-glass-muted mb-0.5">
                      Developer
                    </span>
                    {project.assignedDeveloperId && project.assignedDeveloperName ? (
                      <Link
                        href={`/client/developers/${encodeURIComponent(project.assignedDeveloperId)}`}
                        className="inline-flex items-center gap-2 font-semibold br-glass-title hover:text-[#2563EB] transition-colors"
                      >
                        {project.developerAvatarUrl ? (
                          <img
                            src={project.developerAvatarUrl}
                            alt={project.assignedDeveloperName}
                            className="w-6 h-6 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <span className="w-6 h-6 rounded-full bg-[#2563EB]/15 text-[#2563EB] text-[10px] font-bold grid place-items-center shrink-0">
                            {getInitials(project.assignedDeveloperName)}
                          </span>
                        )}
                        <span className="truncate max-w-[130px]">
                          {project.assignedDeveloperName}
                        </span>
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 br-glass-muted font-medium">
                        <UserCheck className="w-3.5 h-3.5 opacity-70" />
                        Unassigned
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 sm:min-w-[110px]">
                    <span className="block text-[11px] uppercase tracking-[0.03em] br-glass-muted mb-0.5">
                      {project.targetDate ? 'Target Date' : 'Updated'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium br-glass-title whitespace-nowrap">
                      <Calendar className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      {project.targetDate || project.lastUpdated}
                    </span>
                  </div>
                </div>

                {/* Right: Progress & Actions */}
                <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0 lg:border-l br-glass-divider lg:pl-5">
                  <div className="w-[88px] shrink-0">
                    <div className="flex items-center justify-between text-[11px] br-glass-muted mb-1">
                      <span>Progress</span>
                      <span className="font-semibold br-glass-title tabular-nums">
                        {project.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#2563EB]/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {project.conversationId && (
                      <Link
                        href={`/client/messages?conversationId=${encodeURIComponent(project.conversationId)}`}
                        aria-label={`Open chat for ${project.name}`}
                        title="Project Chat"
                        className="dev-btn dev-soft h-9 w-9 grid place-items-center shrink-0"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </Link>
                    )}
                    <Link
                      href={`/client/projects/${encodeURIComponent(project.id)}`}
                      className="dev-btn dev-blue h-9 px-3.5 text-[12.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      Open
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="br-dash-panel overflow-x-auto br-dash-scroll p-3.5 sm:p-5">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#c3dceb] text-[14px] text-[#4b5a66]">
                  <th className="pb-3 pr-4 font-normal">Project</th>
                  <th className="pb-3 pr-4 font-normal">Category</th>
                  <th className="pb-3 pr-4 font-normal">Developer</th>
                  <th className="pb-3 pr-4 font-normal">Status</th>
                  <th className="pb-3 pr-4 font-normal">Updated</th>
                  <th className="pb-3 text-right font-normal">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c3dceb] text-[14px]">
                {filtered.map((project) => (
                  <tr key={project.id} className="hover:bg-[#0a73ff]/5 transition-colors">
                    <td className="py-3.5 pr-4 font-semibold text-[#171d22]">
                      <Link
                        href={`/client/projects/${encodeURIComponent(project.id)}`}
                        className="hover:text-[#2563EB]"
                      >
                        {project.name}
                      </Link>
                    </td>
                    <td className="py-3.5 pr-4 text-[#4b5a66]">{project.category}</td>
                    <td className="py-3.5 pr-4 text-[#4b5a66]">
                      {project.assignedDeveloperId && project.assignedDeveloperName ? (
                        <Link
                          href={`/client/developers/${encodeURIComponent(project.assignedDeveloperId)}`}
                          className="font-medium text-[#172b4d] hover:text-[#2563EB] hover:underline"
                        >
                          {project.assignedDeveloperName}
                        </Link>
                      ) : (
                        'Unassigned'
                      )}
                    </td>
                    <td className="py-3.5 pr-4">
                      <StatusBadge label={project.statusLabel} />
                    </td>
                    <td className="py-3.5 pr-4 text-[#4b5a66]">{project.lastUpdated}</td>
                    <td className="py-3.5 text-right">
                      <Link
                        href={`/client/projects/${encodeURIComponent(project.id)}`}
                        className="text-[13.5px] font-medium text-[#0a73ff] hover:underline"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
