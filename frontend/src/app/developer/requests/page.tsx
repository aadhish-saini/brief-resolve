'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Check,
  Clock,
  DollarSign,
  Eye,
  Inbox,
  Info,
  X,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import type { DevProjectRequest } from '@/types/developer-workspace';
import { ButtonSpinner, CardGridSkeleton } from '@/components/ui/LoadingPrimitives';

type FilterTab = 'pending' | 'accepted' | 'declined' | 'all';

export default function DeveloperRequestsPage() {
  const { requests, loading, searchQuery, acceptRequest, declineRequest } = useDeveloperWorkspace();
  const [tab, setTab] = useState<FilterTab>('pending');
  const [selected, setSelected] = useState<DevProjectRequest | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<{ id: string; action: 'accept' | 'decline' } | null>(
    null
  );

  const counts = useMemo(
    () => ({
      pending: requests.filter((r) => r.status === 'pending').length,
      accepted: requests.filter((r) => r.status === 'accepted').length,
      declined: requests.filter((r) => r.status === 'declined').length,
      all: requests.length,
    }),
    [requests]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      const tabOk = tab === 'all' || r.status === tab;
      const qOk =
        !q ||
        r.projectTitle.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.requiredSkills.some((s) => s.toLowerCase().includes(q));
      return tabOk && qOk;
    });
  }, [requests, tab, searchQuery]);

  function notify(text: string, tone: 'ok' | 'err' = 'ok') {
    setFeedback({ tone, text });
    window.setTimeout(() => setFeedback(null), 3600);
  }

  async function handleAccept(req: DevProjectRequest) {
    if (busyAction) return;
    setBusyAction({ id: req.id, action: 'accept' });
    try {
      await acceptRequest(req.id);
      setSelected(null);
      notify(`Accepted "${req.projectTitle}". It is now available in My Projects.`, 'ok');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to accept request.', 'err');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDecline(req: DevProjectRequest) {
    if (busyAction) return;
    setBusyAction({ id: req.id, action: 'decline' });
    try {
      await declineRequest(req.id);
      setSelected(null);
      notify(`Declined "${req.projectTitle}".`, 'ok');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to decline request.', 'err');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-[14px] overflow-hidden">
      {/* Pinned Header */}
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-2.5 px-0.5">
        <div className="min-w-0">
          <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
            Project Requests
          </h1>
          <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
            Review client project invitations carefully before accepting or declining.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e1eefe] border border-[#bcd6fb] text-[#1457e6] px-3 py-1 text-[11.5px] font-medium shrink-0">
          <Info className="w-3.5 h-3.5" />
          Preview workspace requests
        </span>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.tone === 'err' ? 'alert' : 'status'}
          className={`shrink-0 rounded-[10px] border px-3.5 py-2 text-[13px] flex items-center justify-between gap-2 ${
            feedback.tone === 'err'
              ? 'border-[#f5c2c7] bg-[#fdf0f2] text-[#b42318]'
              : 'border-[#22C55E]/40 bg-[#e6f9ed] text-[#15803d]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="hover:opacity-80 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="shrink-0 flex flex-wrap items-center gap-2">
        {(
          [
            ['pending', 'Pending'],
            ['accepted', 'Accepted'],
            ['declined', 'Declined'],
            ['all', 'All Requests'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`dev-btn h-[36px] px-3.5 text-[13px] font-medium inline-flex items-center gap-2 ${
              tab === id ? 'dev-blue' : 'dev-soft'
            }`}
          >
            <span>{label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                tab === id
                  ? 'bg-white/20 text-white'
                  : 'bg-[#dbe8f6] text-[#101828]'
              }`}
            >
              {counts[id]}
            </span>
          </button>
        ))}
      </div>

      {/* Scrollable Requests List */}
      <div className="flex-1 min-h-0 overflow-y-auto dev-scroll pr-0.5 sm:pr-1">
        {loading && requests.length === 0 ? (
          <CardGridSkeleton
            count={4}
            className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 pb-4"
          />
        ) : filtered.length === 0 ? (
          <div className="dev-box p-10 text-center">
            <Inbox className="w-8 h-8 text-[#667085] mx-auto mb-2" />
            <h2 className="text-[15px] font-semibold text-[#101828]">
              No matching project requests
            </h2>
            <p className="text-[13px] text-[#475467] mt-1">
              Switch status tabs or clear your search filter to see other invitations.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 pb-4">
            {filtered.map((req) => (
              <article
                key={req.id}
                className="dev-box p-4 sm:p-5 flex flex-col gap-3.5 min-w-0 transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#2f6bff] text-white text-[13px] font-semibold grid place-items-center shrink-0">
                      {req.clientInitials}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[15.5px] font-bold text-[#101828] truncate">
                        {req.projectTitle}
                      </h2>
                      <p className="text-[12.5px] text-[#475467] truncate">
                        From {req.clientName} · {req.dateReceived}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize shrink-0 ${
                      req.status === 'pending'
                        ? 'bg-[#fef3c7] text-[#b54708]'
                        : req.status === 'accepted'
                        ? 'bg-[#e6f9ed] text-[#15803d]'
                        : 'bg-[#fdf0f2] text-[#b42318]'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                <p className="text-[13.5px] leading-relaxed text-[#344054] line-clamp-2">
                  {req.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {req.requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[11.5px] font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[#475467] pt-1 border-t border-[#dbe8f6]">
                  <span className="inline-flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-[#1457e6]" />
                    {req.budgetRange || 'Budget TBD'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#1457e6]" />
                    {req.timeline || 'Timeline TBD'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#1457e6]" />
                    {req.experienceLevel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelected(req)}
                    className="dev-btn dev-soft h-[34px] px-3 text-[12.5px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View Details
                  </button>

                  {req.status === 'pending' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyAction?.id === req.id}
                        onClick={() => void handleDecline(req)}
                        className="dev-btn h-[34px] px-3 text-[12.5px] font-medium text-[#b42318] bg-[#fdf0f2] border border-[#f5c2c7] inline-flex items-center justify-center gap-1.5 disabled:opacity-65"
                      >
                        {busyAction?.id === req.id && busyAction.action === 'decline' && (
                          <ButtonSpinner className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {busyAction?.id === req.id && busyAction.action === 'decline'
                            ? 'Declining...'
                            : 'Decline'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAction?.id === req.id}
                        onClick={() => void handleAccept(req)}
                        className="dev-btn dev-blue h-[34px] px-3.5 text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-65"
                      >
                        {busyAction?.id === req.id && busyAction.action === 'accept' ? (
                          <ButtonSpinner className="w-3.5 h-3.5" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {busyAction?.id === req.id && busyAction.action === 'accept'
                            ? 'Accepting...'
                            : 'Accept Request'}
                        </span>
                      </button>
                    </div>
                  ) : req.status === 'accepted' ? (
                    <Link
                      href={`/developer/projects/${req.projectId}`}
                      className="dev-btn dev-blue h-[34px] px-3.5 text-[12.5px] font-medium inline-flex items-center gap-1.5"
                    >
                      Open Workspace
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Request Detail Review Modal (NEVER auto-assigns on view) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#0b2545]/45 backdrop-blur-[3px] grid place-items-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="req-modal-title"
            className="dev-modal w-full max-w-[600px] max-h-[88dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-5 py-4 border-b border-[#dbe8f6] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-[0.04em] text-[#667085] font-medium">
                  Project Invitation Preview
                </span>
                <h2
                  id="req-modal-title"
                  className="text-[18px] font-bold text-[#101828] mt-0.5 break-words"
                >
                  {selected.projectTitle}
                </h2>
                <p className="text-[13px] text-[#475467]">
                  Client: {selected.clientName} · Received {selected.dateReceived}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="dev-btn w-8 h-8 grid place-items-center shrink-0"
              >
                <X className="w-4 h-4 text-[#101828]" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto dev-scroll p-5 space-y-4 text-[13.5px]">
              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#667085] mb-1">
                  Project Description
                </h3>
                <p className="text-[#344054] leading-relaxed">{selected.description}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3">
                  <span className="block text-[11px] text-[#667085] uppercase">
                    Budget Range
                  </span>
                  <span className="font-semibold text-[#101828] text-[13px]">
                    {selected.budgetRange || 'Not specified'}
                  </span>
                </div>
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3">
                  <span className="block text-[11px] text-[#667085] uppercase">
                    Expected Timeline
                  </span>
                  <span className="font-semibold text-[#101828] text-[13px]">
                    {selected.timeline || 'Not specified'}
                  </span>
                </div>
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3">
                  <span className="block text-[11px] text-[#667085] uppercase">
                    Experience Level
                  </span>
                  <span className="font-semibold text-[#101828] text-[13px]">
                    {selected.experienceLevel}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#667085] mb-1.5">
                  Required Skills
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {selected.requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-1 text-[12px] font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {selected.status === 'pending' && (
                <div className="rounded-[10px] border border-[#bcd6fb] bg-[#f0f7ff] p-3 text-[12.5px] text-[#1457e6] flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Viewing this request does not assign the project to you. Click{' '}
                    <strong>Accept Request</strong> only when you are ready to commit and add it to
                    My Projects.
                  </span>
                </div>
              )}
            </div>

            <div className="shrink-0 px-5 py-3.5 border-t border-[#dbe8f6] bg-[#f8fbff] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="dev-btn dev-soft h-[36px] px-4 text-[13px] font-medium"
              >
                Close
              </button>
              {selected.status === 'pending' && (
                <>
                  <button
                    type="button"
                    disabled={busyAction?.id === selected.id}
                    onClick={() => void handleDecline(selected)}
                    className="dev-btn h-[36px] px-4 text-[13px] font-medium text-[#b42318] bg-[#fdf0f2] border border-[#f5c2c7] inline-flex items-center justify-center gap-1.5 disabled:opacity-65"
                  >
                    {busyAction?.id === selected.id && busyAction.action === 'decline' && (
                      <ButtonSpinner className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {busyAction?.id === selected.id && busyAction.action === 'decline'
                        ? 'Declining...'
                        : 'Decline Request'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction?.id === selected.id}
                    onClick={() => void handleAccept(selected)}
                    className="dev-btn dev-blue h-[36px] px-4 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-65"
                  >
                    {busyAction?.id === selected.id && busyAction.action === 'accept' ? (
                      <ButtonSpinner className="w-4 h-4" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>
                      {busyAction?.id === selected.id && busyAction.action === 'accept'
                        ? 'Accepting...'
                        : 'Accept Request'}
                    </span>
                  </button>
                </>
              )}
              {selected.status === 'accepted' && (
                <Link
                  href={`/developer/projects/${selected.projectId}`}
                  className="dev-btn dev-blue h-[36px] px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  Open Workspace
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
