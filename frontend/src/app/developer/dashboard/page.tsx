'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Clock,
  Download,
  FileText,
  FolderKanban,
  Inbox,
  MessageSquare,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import { ProfileCompletionBanner } from '@/components/developer/ProfileCompletionBanner';
import { ListSkeleton, SkeletonBlock } from '@/components/ui/LoadingPrimitives';

export default function DeveloperDashboardPage() {
  const { profile, schemaReady, loading, projects, requests, files, conversations } =
    useDeveloperWorkspace();

  const stats = useMemo(() => {
    const activeProjects = projects.filter((p) => p.status === 'Active').length;
    const newRequests = requests.filter((r) => r.status === 'pending').length;
    const pendingDeliverables = projects.reduce(
      (sum, p) => sum + p.deliverables.filter((d) => d.submissionStatus !== 'Submitted').length,
      0
    );
    const unreadMessages = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
    return { activeProjects, newRequests, pendingDeliverables, unreadMessages };
  }, [projects, requests, conversations]);

  const firstName = profile.fullName.split(' ')[0] || 'Developer';

  return (
    <div className="h-full min-h-0 overflow-y-auto overflow-x-hidden dev-scroll pr-0.5 sm:pr-1">
      <div className="flex flex-col gap-4 pb-4">
        {/* Welcome Header */}
        <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
          <div>
            <h1 className="text-[24px] xl:text-[28px] font-bold text-[#101828] leading-tight">
              Welcome back, {firstName}
            </h1>
            <p className="mt-0.5 text-[13.5px] xl:text-[14.5px] text-[#344054]">
              Here is an overview of your assigned projects, invitations, files, and messages.
            </p>
          </div>
          {!schemaReady && (
            <span className="rounded-full bg-[#fef3c7] border border-[#fde68a] text-[#b54708] px-2.5 py-0.5 text-[11px] font-medium">
              Run schema.sql to enable live database tables
            </span>
          )}
        </div>

        {/* Profile Completion Reminder (real fields only) */}
        <ProfileCompletionBanner profile={profile} />

        {/* 4 Compact Overview Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4">
          {[
            {
              label: 'Active Projects',
              value: stats.activeProjects,
              href: '/developer/projects',
              icon: FolderKanban,
              accent: 'bg-[#e1eefe] text-[#1457e6]',
            },
            {
              label: 'New Project Requests',
              value: stats.newRequests,
              href: '/developer/requests',
              icon: Inbox,
              accent: 'bg-[#fef3c7] text-[#b54708]',
            },
            {
              label: 'Pending Deliverables',
              value: stats.pendingDeliverables,
              href: '/developer/projects',
              icon: Clock,
              accent: 'bg-[#e6f9ed] text-[#079455]',
            },
            {
              label: 'Unread Messages',
              value: stats.unreadMessages,
              href: '/developer/messages',
              icon: MessageSquare,
              accent: 'bg-[#f3e8ff] text-[#7e22ce]',
            },
          ].map(({ label, value, href, icon: Icon, accent }) => (
            <Link
              key={label}
              href={href}
              className="dev-card p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[12px] xl:text-[12.5px] text-[#475467] truncate">{label}</p>
                {loading ? (
                  <SkeletonBlock className="mt-1.5 h-6 w-10" />
                ) : (
                  <p className="mt-1 text-[24px] font-bold text-[#101828] leading-none tabular-nums">
                    {value}
                  </p>
                )}
              </div>
              <span className={`w-10 h-10 rounded-[11px] grid place-items-center shrink-0 ${accent}`}>
                <Icon className="w-5 h-5" />
              </span>
            </Link>
          ))}
        </section>

        {/* Main 2-Column Overview Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Recent Projects */}
          <section className="xl:col-span-7 dev-box p-4 sm:p-5 flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#101828]">Recent Projects</h2>
              <Link
                href="/developer/projects"
                className="text-[13px] font-medium text-[#1457e6] hover:underline inline-flex items-center gap-0.5"
              >
                View all <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {loading && projects.length === 0 ? (
              <ListSkeleton rows={3} />
            ) : projects.length === 0 ? (
              <p className="text-[13px] text-[#667085] py-4">No assigned projects yet.</p>
            ) : (
            <div className="overflow-x-auto dev-scroll">
              <table className="w-full min-w-[540px] text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#dbe8f6] text-[#475467]">
                    <th className="pb-2.5 pr-3 font-medium">Project</th>
                    <th className="pb-2.5 pr-3 font-medium">Client</th>
                    <th className="pb-2.5 pr-3 font-medium">Status</th>
                    <th className="pb-2.5 pr-3 font-medium">Deadline</th>
                    <th className="pb-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dbe8f6]">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-[#eef6fe] transition-colors">
                      <td className="py-3 pr-3 font-semibold text-[#101828]">{p.title}</td>
                      <td className="py-3 pr-3 text-[#344054]">{p.clientName}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
                            p.status === 'Active'
                              ? 'bg-[#e6f9ed] text-[#079455]'
                              : p.status === 'Completed'
                                ? 'bg-[#e1eefe] text-[#1457e6]'
                                : 'bg-[#fef3c7] text-[#b54708]'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-[#475467] whitespace-nowrap">{p.deadline}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <Link
                          href={`/developer/projects/${p.id}`}
                          className="text-[12.5px] font-semibold text-[#2f6bff] hover:underline"
                        >
                          View Project
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </section>

          {/* New Project Requests */}
          <section className="xl:col-span-5 dev-box p-4 sm:p-5 flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#101828]">New Project Requests</h2>
              <Link
                href="/developer/requests"
                className="text-[13px] font-medium text-[#1457e6] hover:underline inline-flex items-center gap-0.5"
              >
                See all <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {loading && requests.length === 0 ? (
              <ListSkeleton rows={2} />
            ) : requests.filter((r) => r.status === 'pending').length === 0 ? (
              <p className="text-[13px] text-[#667085] py-4">No pending invitations right now.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {requests
                  .filter((r) => r.status === 'pending')
                  .slice(0, 2)
                  .map((req) => (
                    <div
                      key={req.id}
                      className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-3.5 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-[14px] font-bold text-[#101828] truncate">
                            {req.projectTitle}
                          </h3>
                          <p className="text-[12px] text-[#475467]">From {req.clientName}</p>
                        </div>
                        {req.budgetRange && (
                          <span className="text-[11.5px] font-semibold text-[#1457e6] bg-[#e1eefe] rounded-full px-2 py-0.5 shrink-0">
                            {req.budgetRange}
                          </span>
                        )}
                      </div>
                      <p className="text-[12.5px] text-[#344054] line-clamp-2">{req.description}</p>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap gap-1 min-w-0">
                          {req.requiredSkills.slice(0, 3).map((s) => (
                            <span
                              key={s}
                              className="dev-soft rounded-full px-2 py-0.5 text-[11px]"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                        <Link
                          href="/developer/requests"
                          className="text-[12px] font-semibold text-[#2f6bff] hover:underline whitespace-nowrap shrink-0"
                        >
                          View Request
                        </Link>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>

        {/* Bottom 2-Column Row: Recent Files + Recent Messages */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Recent Files */}
          <section className="xl:col-span-7 dev-box p-4 sm:p-5 flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#101828]">Recent Files</h2>
              <Link
                href="/developer/files"
                className="text-[13px] font-medium text-[#1457e6] hover:underline inline-flex items-center gap-0.5"
              >
                All files <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {loading && files.length === 0 ? (
              <ListSkeleton rows={3} />
            ) : files.length === 0 ? (
              <p className="text-[13px] text-[#667085] py-4">No files shared yet.</p>
            ) : (
            <div className="divide-y divide-[#dbe8f6]">
              {files.slice(0, 4).map((f) => (
                <div
                  key={f.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-[13px]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-[8px] bg-[#e1eefe] text-[#1457e6] grid place-items-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#101828] truncate">{f.name}</p>
                      <p className="text-[11.5px] text-[#667085] truncate">
                        {f.type} · {f.projectName} · {f.uploadedBy} ({f.uploadDate})
                      </p>
                    </div>
                  </div>

                  {f.url ? (
                    <a
                      href={f.url}
                      download={f.name}
                      className="dev-btn dev-soft h-8 px-2.5 text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  ) : (
                    <span
                      title="Attach Supabase Storage URL to enable real download"
                      className="text-[11.5px] text-[#667085] bg-[#eef6fe] px-2.5 py-1 rounded-[7px] shrink-0"
                    >
                      Preview only
                    </span>
                  )}
                </div>
              ))}
            </div>
            )}
          </section>

          {/* Recent Messages */}
          <section className="xl:col-span-5 dev-box p-4 sm:p-5 flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#101828]">Recent Messages</h2>
              <Link
                href="/developer/messages"
                className="text-[13px] font-medium text-[#1457e6] hover:underline inline-flex items-center gap-0.5"
              >
                Open Chat <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {loading && conversations.length === 0 ? (
              <ListSkeleton rows={3} />
            ) : conversations.length === 0 ? (
              <p className="text-[13px] text-[#667085] py-4">No messages yet.</p>
            ) : (
            <div className="divide-y divide-[#dbe8f6]">
              {conversations.slice(0, 3).map((c) => {
                const last = c.messages[c.messages.length - 1];
                return (
                  <Link
                    key={c.id}
                    href="/developer/messages"
                    className="py-2.5 flex items-start justify-between gap-3 hover:bg-[#eef6fe] rounded-[8px] px-1 -mx-1 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#101828] truncate">
                        {c.clientName}{' '}
                        <span className="font-normal text-[12px] text-[#667085]">
                          · {c.projectName || 'General'}
                        </span>
                      </p>
                      <p className="text-[12.5px] text-[#475467] truncate mt-0.5">
                        {last?.text ?? 'No messages yet.'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[11px] text-[#667085] block">{c.lastTimestamp}</span>
                      {c.unreadCount > 0 && (
                        <span className="inline-block mt-1 w-2 h-2 rounded-full bg-[#f0282d]" />
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
