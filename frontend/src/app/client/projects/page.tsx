'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  FolderKanban,
  LayoutGrid,
  List,
  Plus,
  Search,
} from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { ProjectStatus } from '@/types/workspace';

const STATUS_TABS: Array<'All Projects' | ProjectStatus> = [
  'All Projects',
  'Draft',
  'In Clarification',
  'Ready for Development',
  'In Progress',
  'Under Review',
  'Completed',
  'On Hold',
];

export default function ClientProjectsPage() {
  const { projects, openCreateModal, isHydrated, projectLoadError } = useClientWorkspace();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All Projects' | ProjectStatus>(
    'All Projects'
  );
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
      const matchesStatus = statusFilter === 'All Projects' || p.status === statusFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.assignedDeveloperName?.toLowerCase().includes(q) ?? false);
      return matchesStatus && matchesQuery;
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [projects, search, statusFilter, sortBy]);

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
            Manage and track all your projects and briefs in one place.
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

      {!isHydrated && <p className="text-sm text-slate-600" role="status">Loading your projects…</p>}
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

      {/* Project Display — scrolls internally only */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden br-dash-scroll pr-1">
      {filtered.length === 0 ? (
        <div className="br-dash-panel border border-dashed border-[#a9cbe0] p-12 text-center">
          <FolderKanban className="w-8 h-8 text-[#7b8a96] mx-auto mb-2" />
          <p className="text-[15px] font-semibold text-[#171d22]">No projects match your filters</p>
          <p className="text-[13.5px] text-[#4b5a66] mt-1">
            Try clearing your search or selecting &ldquo;All Projects&rdquo;.
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[20px]">
          {filtered.map((project) => (
            <article
              key={project.id}
              className="br-dash-card br-dash-card-hover p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[16px] font-semibold text-[#171d22]">{project.name}</h2>
                  <StatusBadge label={project.status} />
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#4b5a66] line-clamp-2">
                  {project.description}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 text-[12.5px] text-[#4b5a66]">
                  <div>
                    <span className="block text-[#7b8a96]">Developer</span>
                    <span className="font-medium text-[#171d22]">
                      {project.assignedDeveloperName ?? 'Unassigned'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#7b8a96]">Packet</span>
                    <span className="font-medium text-[#171d22]">
                      {project.packet.packetCode} v{project.packet.version}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#c3dceb]">
                <div className="flex items-center justify-between text-[12.5px] text-[#4b5a66] mb-1.5">
                  <span>Progress</span>
                  <span className="font-semibold text-[#171d22] tabular-nums">
                    {project.progress}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#c3dceb] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0a73ff] transition-all duration-300"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[12px] text-[#7b8a96]">Updated {project.lastUpdated}</span>
                  <Link
                    href={`/client/projects/${project.id}`}
                    className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[#0a73ff] hover:underline"
                  >
                    Open Workspace <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="br-dash-panel overflow-x-auto br-dash-scroll p-5">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#c3dceb] text-[14px] text-[#4b5a66]">
                <th className="pb-3 pr-4 font-normal">Project</th>
                <th className="pb-3 pr-4 font-normal">Developer</th>
                <th className="pb-3 pr-4 font-normal">Status</th>
                <th className="pb-3 pr-4 font-normal">Packet</th>
                <th className="pb-3 pr-4 font-normal">Updated</th>
                <th className="pb-3 text-right font-normal">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#c3dceb] text-[14px]">
              {filtered.map((project) => (
                <tr key={project.id} className="hover:bg-[#0a73ff]/5 transition-colors">
                  <td className="py-3.5 pr-4 font-semibold text-[#171d22]">{project.name}</td>
                  <td className="py-3.5 pr-4 text-[#4b5a66]">
                    {project.assignedDeveloperName ?? 'Unassigned'}
                  </td>
                  <td className="py-3.5 pr-4">
                    <StatusBadge label={project.status} />
                  </td>
                  <td className="py-3.5 pr-4 text-[#4b5a66]">
                    {project.packet.packetCode} v{project.packet.version}
                  </td>
                  <td className="py-3.5 pr-4 text-[#4b5a66]">{project.lastUpdated}</td>
                  <td className="py-3.5 text-right">
                    <Link
                      href={`/client/projects/${project.id}`}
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
