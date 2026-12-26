'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, ChevronRight, FolderKanban, MessageSquare } from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import type { DevProjectStatus } from '@/types/developer-workspace';
import { CardGridSkeleton } from '@/components/ui/LoadingPrimitives';

const FILTERS: Array<'All Projects' | DevProjectStatus> = [
  'All Projects',
  'Active',
  'Pending',
  'Completed',
  'On Hold',
];

export default function DeveloperProjectsPage() {
  const { projects, loading, searchQuery } = useDeveloperWorkspace();
  const [statusFilter, setStatusFilter] = useState<'All Projects' | DevProjectStatus>(
    'All Projects'
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      const okStatus = statusFilter === 'All Projects' || p.status === statusFilter;
      const okQ =
        !q ||
        `${p.title} ${p.clientName} ${p.category ?? ''} ${p.description}`
          .toLowerCase()
          .includes(q);
      return okStatus && okQ;
    });
  }, [projects, statusFilter, searchQuery]);

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-0.5">
        <div>
          <h1 className="text-[24px] xl:text-[28px] font-bold text-[#101828]">My Projects</h1>
          <p className="text-[13.5px] text-[#344054]">
            Projects assigned to or accepted by your developer account.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto dev-scroll pb-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`h-8 px-3 rounded-[8px] text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                statusFilter === f
                  ? 'bg-[#2f6bff] text-white'
                  : 'bg-[#f4f9fe] border border-[#dbe8f6] text-[#344054] hover:bg-[#e1eefe]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden dev-scroll pr-0.5">
        {loading && projects.length === 0 ? (
          <CardGridSkeleton count={4} className="flex flex-col gap-3 pb-3" />
        ) : filtered.length === 0 ? (
          <div className="dev-box p-12 text-center">
            <FolderKanban className="w-8 h-8 text-[#667085] mx-auto mb-2" />
            <p className="text-[15px] font-semibold text-[#101828]">No matching projects</p>
            <p className="text-[13px] text-[#475467] mt-1">
              Accept an invitation from Project Requests or adjust your status filter.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-3">
            {filtered.map((p) => (
              <article
                key={p.id}
                className="br-glass-project-card px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center gap-3.5 sm:gap-4 lg:gap-5"
              >
                {/* Left: Title, Status, Category & Description */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/developer/projects/${encodeURIComponent(p.id)}`}
                      className="text-[16px] font-bold br-glass-title hover:text-[#2563EB] transition-colors break-words sm:truncate"
                    >
                      {p.title}
                    </Link>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                        p.status === 'Active'
                          ? 'bg-[#e6f9ed] text-[#079455]'
                          : p.status === 'Completed'
                          ? 'bg-[#e1eefe] text-[#1457e6]'
                          : 'bg-[#fef3c7] text-[#b54708]'
                      }`}
                    >
                      {p.status}
                    </span>
                    {p.category && (
                      <span className="br-glass-chip rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap">
                        {p.category}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed br-glass-muted line-clamp-2">
                    {p.description || 'No project description provided yet.'}
                  </p>
                </div>

                {/* Middle: Client Info & Dates */}
                <div className="flex flex-wrap lg:flex-nowrap items-center gap-3.5 sm:gap-4 lg:gap-6 lg:border-l br-glass-divider lg:pl-5 shrink-0 text-[12.5px]">
                  <div className="min-w-0 sm:min-w-[150px]">
                    <span className="block text-[11px] uppercase tracking-[0.03em] br-glass-muted mb-0.5">
                      Client
                    </span>
                    <div className="inline-flex items-center gap-2 font-semibold br-glass-title">
                      {p.clientAvatarUrl ? (
                        <img
                          src={p.clientAvatarUrl}
                          alt={p.clientName}
                          className="w-6 h-6 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-[#14B8A6]/18 text-[#0f766e] text-[10px] font-bold grid place-items-center shrink-0">
                          {p.clientInitials}
                        </span>
                      )}
                      <span className="truncate max-w-[130px]">{p.clientName}</span>
                    </div>
                  </div>

                  <div className="min-w-0 sm:min-w-[116px]">
                    <span className="block text-[11px] uppercase tracking-[0.03em] br-glass-muted mb-0.5">
                      {p.deadline && p.deadline !== 'TBD' ? 'Deadline' : 'Started'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium br-glass-title whitespace-nowrap">
                      <Calendar className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      {p.deadline && p.deadline !== 'TBD' ? p.deadline : p.startDate}
                    </span>
                  </div>
                </div>

                {/* Right: Progress & Actions */}
                <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0 lg:border-l br-glass-divider lg:pl-5">
                  <div className="w-[88px] shrink-0">
                    <div className="flex justify-between text-[11px] br-glass-muted mb-1">
                      <span>Progress</span>
                      <span className="font-semibold br-glass-title tabular-nums">
                        {p.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#2563EB]/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={
                        p.conversationId
                          ? `/developer/messages?conversationId=${encodeURIComponent(p.conversationId)}`
                          : '/developer/messages'
                      }
                      aria-label={`Open chat for ${p.title}`}
                      title="Project Chat"
                      className="dev-btn dev-soft h-9 w-9 grid place-items-center shrink-0"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/developer/projects/${encodeURIComponent(p.id)}`}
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
        )}
      </div>
    </div>
  );
}
