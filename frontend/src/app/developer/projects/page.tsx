'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, ChevronRight, FolderKanban } from 'lucide-react';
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
        `${p.title} ${p.clientName} ${p.description}`.toLowerCase().includes(q);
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
          <CardGridSkeleton
            count={6}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-3"
          />
        ) : filtered.length === 0 ? (
          <div className="dev-box p-12 text-center">
            <FolderKanban className="w-8 h-8 text-[#667085] mx-auto mb-2" />
            <p className="text-[15px] font-semibold text-[#101828]">No matching projects</p>
            <p className="text-[13px] text-[#475467] mt-1">
              Accept an invitation from Project Requests or adjust your status filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-3">
            {filtered.map((p) => (
              <article key={p.id} className="dev-card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-[17px] font-bold text-[#101828] truncate">{p.title}</h2>
                      <p className="text-[12.5px] text-[#475467] mt-0.5">
                        Client: <strong className="text-[#101828]">{p.clientName}</strong>
                      </p>
                    </div>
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
                  </div>

                  <p className="mt-2.5 text-[13px] leading-relaxed text-[#344054] line-clamp-2">
                    {p.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#475467]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> Start: {p.startDate}
                    </span>
                    <span>Due: {p.deadline}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#dbe8f6]">
                  <div className="flex justify-between text-[12px] text-[#475467] mb-1">
                    <span>Progress</span>
                    <span className="font-semibold text-[#101828] tabular-nums">{p.progress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#dbe8f6] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2f6bff]"
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11.5px] text-[#667085]">Updated {p.lastUpdated}</span>
                    <Link
                      href={`/developer/projects/${p.id}`}
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2f6bff] hover:underline"
                    >
                      Open Workspace <ChevronRight className="w-4 h-4" />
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
