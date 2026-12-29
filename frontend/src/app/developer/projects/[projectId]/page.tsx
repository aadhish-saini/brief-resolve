'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Send,
  Upload,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import { KickoffReviewPanel } from '@/components/layout/KickoffReviewPanel';
import { MessageStatusTicks } from '@/components/chat/MessageStatusTicks';
import { getMessageStatus } from '@/lib/chat/messages';
import { ListSkeleton, SkeletonBlock } from '@/components/ui/LoadingPrimitives';

type DevTab =
  | 'overview'
  | 'brief'
  | 'kickoff'
  | 'files'
  | 'deliverables'
  | 'messages'
  | 'changes';

const TABS: Array<{ id: DevTab; label: string }> = [
  { id: 'overview', label: 'Project Overview' },
  { id: 'brief', label: 'Project Brief / Requirements' },
  { id: 'kickoff', label: 'Kickoff Review' },
  { id: 'files', label: 'Client Files' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'messages', label: 'Messages' },
  { id: 'changes', label: 'Change Requests' },
];

export default function DeveloperProjectWorkspacePage() {
  const params = useParams<{ projectId: string }>();
  const searchParams = useSearchParams();
  const {
    projects,
    loading,
    files,
    conversations,
    submitDeliverable,
    respondToChangeRequest,
    sendMessage,
  } = useDeveloperWorkspace();

  const initialTab = searchParams.get('tab') as DevTab | null;
  const [activeTab, setActiveTab] = useState<DevTab>(
    TABS.some((t) => t.id === initialTab) ? (initialTab as DevTab) : 'overview'
  );
  const [msgDraft, setMsgDraft] = useState('');
  const [crNotes, setCrNotes] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [kickoffDecisions, setKickoffDecisions] = useState<Array<{
    id: string;
    question: string;
    requirement: { evidence: string; explanation?: string };
    decision: 'yes' | 'no' | null;
    resolution: string | null;
    resolved_at: string | null;
  }>>([]);

  useEffect(() => {
    if (initialTab && TABS.some((t) => t.id === initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (activeTab !== 'brief' || !/^[0-9a-f-]{36}$/i.test(params.projectId)) return;
    const controller = new AbortController();
    fetch(`/api/projects/${encodeURIComponent(params.projectId)}/kickoff`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((payload) => {
        if (controller.signal.aborted || !payload?.ok || !Array.isArray(payload.blockers)) return;
        setKickoffDecisions(payload.blockers.filter((item: { resolved_at?: string | null }) => Boolean(item.resolved_at)));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [activeTab, params.projectId]);

  const project = projects.find((p) => p.id === params.projectId);
  if (loading && !project) {
    return (
      <div className="flex flex-col gap-3">
        <div className="dev-box p-5 space-y-3">
          <SkeletonBlock className="h-4 w-32 bg-[#e8f1fb]" />
          <SkeletonBlock className="h-7 w-2/3" />
          <SkeletonBlock className="h-3.5 w-1/2 bg-[#e8f1fb]" />
        </div>
        <div className="dev-box p-5">
          <ListSkeleton rows={4} />
        </div>
      </div>
    );
  }
  if (!project) {
    return (
      <div className="dev-box p-10 text-center">
        <h1 className="text-[20px] font-bold text-[#101828]">Project not found</h1>
        <Link
          href="/developer/projects"
          className="mt-4 inline-flex items-center gap-1.5 h-9 px-4 dev-btn dev-blue text-[13px] font-medium"
        >
          Back to My Projects
        </Link>
      </div>
    );
  }

  const projectFiles = files.filter((f) => f.projectId === project.id);
  const thread = conversations.find((c) => c.projectId === project.id);
  const b = project.brief;

  const listCard = (title: string, items: string[]) => (
    <div className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4">
      <h3 className="text-[13.5px] font-bold text-[#101828] mb-2">{title}</h3>
      {items.length === 0 ? (
        <p className="text-[13px] text-[#667085] italic">None listed.</p>
      ) : (
        <ul className="space-y-1.5 text-[13px] text-[#344054]">
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2f6bff] mt-1.5 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
      {/* Header + 6 Tabs */}
      <div className="shrink-0 dev-box px-4 sm:px-5 pt-4 pb-0">
        <Link
          href="/developer/projects"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#475467] hover:text-[#101828] mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Projects
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <h1 className="text-[22px] sm:text-[24px] font-bold text-[#101828]">
              {project.title}
            </h1>
            <p className="text-[13px] text-[#475467]">
              Client: <strong className="text-[#101828]">{project.clientName}</strong> · Packet{' '}
              {b.packetCode} v{b.version} · Due {project.deadline}
            </p>
          </div>
          <span className="rounded-full bg-[#e6f9ed] text-[#079455] px-3 py-1 text-[12px] font-semibold">
            {project.status}
          </span>
        </div>

        <nav
          aria-label="Developer workspace tabs"
          className="flex items-center gap-1 overflow-x-auto dev-scroll border-t border-[#dbe8f6]"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2.5 text-[13px] font-medium border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === t.id
                  ? 'border-[#2f6bff] text-[#2f6bff]'
                  : 'border-transparent text-[#475467] hover:text-[#101828]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Scrollable Active Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden dev-scroll pr-0.5">
        {activeTab === 'kickoff' && <KickoffReviewPanel key={project.id} role="developer" projectId={project.id} />}
        {activeTab === 'overview' && (
          <div className="dev-box p-4 sm:p-5 flex flex-col gap-4">
            <h2 className="text-[16px] font-bold text-[#101828]">Project Overview</h2>
            <p className="text-[14px] leading-relaxed text-[#344054]">{project.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[13px]">
              {[
                { label: 'Client', value: project.clientName },
                { label: 'Start Date', value: project.startDate },
                { label: 'Deadline', value: project.deadline },
                { label: 'Agreed Budget', value: project.budget || 'Not specified' },
              ].map((m) => (
                <div key={m.label} className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-3.5">
                  <span className="block text-[11.5px] text-[#667085]">{m.label}</span>
                  <span className="font-semibold text-[#101828]">{m.value}</span>
                </div>
              ))}
            </div>
            {listCard('Objectives', b.objectives)}
          </div>
        )}

        {activeTab === 'brief' && (
          <div className="dev-box p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#101828]">
                {b.packetCode} · v{b.version} — Approved Requirements
              </h2>
              <span className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[11.5px] font-semibold">
                {b.status}
              </span>
            </div>
            <p className="text-[13.5px] text-[#344054]">{b.overview}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {listCard('Functional Requirements', b.functionalRequirements)}
              {listCard('Non-Functional Requirements', b.nonFunctionalRequirements)}
              {listCard('Technical Requirements', b.technicalRequirements)}
              {listCard('Project Scope', b.scope)}
              {listCard('Deliverables', b.deliverables)}
              {listCard('Constraints', b.constraints)}
              {listCard('Assumptions', b.assumptions)}
              {listCard('Pending Decisions', b.pendingDecisions)}
            </div>
            {kickoffDecisions.length > 0 && (
              <div className="rounded-[12px] border border-[#b7e4c7] bg-[#f3fbf6] p-4">
                <h3 className="text-[13.5px] font-bold text-[#101828] mb-2">
                  Kickoff Decisions Recorded with Client
                </h3>
                <div className="space-y-2.5 text-[13px] text-[#344054]">
                  {kickoffDecisions.map((item) => (
                    <article key={item.id} className="rounded-[9px] border border-[#d6efe0] bg-white p-3">
                      <p className="font-semibold text-[#101828]">{item.question}</p>
                      <blockquote className="mt-1 border-l-2 border-[#cbd5e1] pl-2.5 text-[#475467]">
                        {item.requirement.evidence}
                      </blockquote>
                      {item.requirement.explanation && (
                        <p className="mt-1 text-[12.5px] text-[#475467]">
                          <strong>Blocker note:</strong> {item.requirement.explanation}
                        </p>
                      )}
                      <p className="mt-1.5 text-[#101828]">
                        <strong>{item.decision === 'yes' ? 'Yes.' : 'No.'}</strong> {item.resolution}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'files' && (
          <div className="dev-box p-4 sm:p-5 flex flex-col gap-3">
            <h2 className="text-[16px] font-bold text-[#101828]">Client Files &amp; Attachments</h2>
            {projectFiles.length === 0 ? (
              <p className="text-[13px] text-[#667085]">No files shared on this project yet.</p>
            ) : (
              <div className="divide-y divide-[#dbe8f6]">
                {projectFiles.map((f) => (
                  <div
                    key={f.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-[9px] bg-[#e1eefe] text-[#1457e6] grid place-items-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#101828] truncate">{f.name}</p>
                        <p className="text-[12px] text-[#667085]">
                          {f.type} · {f.sizeLabel} · Uploaded by {f.uploadedBy} ({f.uploadDate})
                        </p>
                      </div>
                    </div>
                    {f.url ? (
                      <a
                        href={f.url}
                        download={f.name}
                        className="dev-btn dev-soft h-8 px-3 text-[12px] font-medium inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </a>
                    ) : (
                      <span className="text-[11.5px] text-[#667085] bg-[#eef6fe] px-2.5 py-1 rounded-[7px]">
                        Storage URL pending
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'deliverables' && (
          <div className="dev-box p-4 sm:p-5 flex flex-col gap-3">
            <h2 className="text-[16px] font-bold text-[#101828]">Deliverables</h2>
            {actionError && (
              <p role="alert" className="rounded-[10px] border border-[#f5332f]/40 bg-[#fdf0f2] px-3 py-2 text-[12.5px] text-[#b91c1c]">
                {actionError}
              </p>
            )}
            {project.deliverables.length === 0 ? (
              <p className="text-[13px] text-[#667085]">No deliverables defined yet.</p>
            ) : (
              project.deliverables.map((d) => (
                <div
                  key={d.id}
                  className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <h3 className="text-[14.5px] font-bold text-[#101828]">{d.title}</h3>
                    <p className="text-[13px] text-[#475467] mt-0.5">{d.description}</p>
                    <p className="text-[12px] text-[#667085] mt-1">
                      Due: {d.dueDate} · Status: <strong>{d.submissionStatus}</strong> · Client
                      review: <strong>{d.clientReviewStatus}</strong>
                    </p>
                  </div>
                  {d.submissionStatus === 'Submitted' ? (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#079455] shrink-0">
                      <CheckCircle2 className="w-4 h-4" /> Submitted
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        setActionError(null);
                        const res = await submitDeliverable(project.id, d.id);
                        if (!res.ok) setActionError(res.error || 'Could not submit deliverable.');
                      }}
                      className="dev-btn dev-blue h-9 px-3.5 text-[12.5px] font-medium inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" /> Mark Submitted
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'messages' && (
          <div className="dev-box p-5 flex flex-col gap-3">
            <h2 className="text-[16px] font-bold text-[#101828]">
              Project Messages ({project.clientName})
            </h2>
            {!thread ? (
              <p className="text-[13px] text-[#667085]">
                No thread opened yet. Visit <Link href="/developer/messages" className="text-[#2f6bff] underline">Messages</Link>.
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-2.5 max-h-[300px] overflow-y-auto dev-scroll pr-1">
                  {thread.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[82%] rounded-[12px] px-3.5 py-2 text-[13px] ${
                        m.sender === 'developer'
                          ? 'self-end bg-[#2f6bff] text-white'
                          : 'self-start bg-[#e8f4fc] border border-[#d3e2f3] text-[#101828]'
                      }`}
                    >
                      <p>{m.text}</p>
                      <span className="mt-1 flex items-center justify-end gap-1 text-[10.5px] opacity-80">
                        <span>{m.timestamp}</span>
                        {m.sender === 'developer' && (
                          <MessageStatusTicks
                            status={getMessageStatus({
                              deliveredAt: m.deliveredAt ?? null,
                              readAt: m.readAt ?? null,
                              localStatus: m.localStatus,
                            })}
                          />
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!msgDraft.trim()) return;
                    sendMessage(thread.id, msgDraft);
                    setMsgDraft('');
                  }}
                  className="flex gap-2 pt-2 border-t border-[#dbe8f6]"
                >
                  <input
                    id="dev-project-msg-input"
                    name="message"
                    type="text"
                    aria-label="Reply to client"
                    value={msgDraft}
                    onChange={(e) => setMsgDraft(e.target.value)}
                    placeholder="Reply to client..."
                    className="flex-1 dev-input"
                  />
                  <button
                    type="submit"
                    className="dev-btn dev-blue h-[38px] px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {activeTab === 'changes' && (
          <div className="dev-box p-5 flex flex-col gap-3">
            <h2 className="text-[16px] font-bold text-[#101828]">Change Requests</h2>
            {actionError && (
              <p role="alert" className="rounded-[10px] border border-[#f5332f]/40 bg-[#fdf0f2] px-3 py-2 text-[12.5px] text-[#b91c1c]">
                {actionError}
              </p>
            )}
            {project.changeRequests.length === 0 ? (
              <p className="text-[13px] text-[#667085]">No change requests for this project.</p>
            ) : (
              project.changeRequests.map((cr) => (
                <div
                  key={cr.id}
                  className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4 flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[14.5px] font-bold text-[#101828]">{cr.title}</h3>
                    <span className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[11px] font-semibold">
                      {cr.status}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#344054]">{cr.description}</p>
                  <p className="text-[12px] text-[#667085]">Reason: {cr.reason}</p>
                  {cr.developerResponse && (
                    <p className="text-[12.5px] text-[#101828] bg-[#e6f9ed] rounded-[8px] px-3 py-2">
                      Your note: {cr.developerResponse}
                    </p>
                  )}
                  {cr.status !== 'Approved' && cr.status !== 'Rejected' && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        id={`dev-proj-cr-note-${cr.id}`}
                        name="response"
                        type="text"
                        aria-label={`Response note for ${cr.title}`}
                        value={crNotes[cr.id] ?? ''}
                        onChange={(e) => setCrNotes((p) => ({ ...p, [cr.id]: e.target.value }))}
                        placeholder="Add technical impact or estimate note..."
                        className="flex-1 dev-input !h-[36px]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          setActionError(null);
                          const res = await respondToChangeRequest(
                            project.id,
                            cr.id,
                            'Approved',
                            crNotes[cr.id] || 'Reviewed and feasible.'
                          );
                          if (!res.ok) setActionError(res.error || 'Could not update change request.');
                        }}
                        className="dev-btn dev-blue h-[36px] px-3 text-[12px] font-medium"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setActionError(null);
                          const res = await respondToChangeRequest(
                            project.id,
                            cr.id,
                            'Rejected',
                            crNotes[cr.id] || 'Needs scope adjustment.'
                          );
                          if (!res.ok) setActionError(res.error || 'Could not update change request.');
                        }}
                        className="dev-btn h-[36px] px-3 text-[12px] font-medium"
                        style={{ color: '#d92d20', background: '#fdf0f2', borderColor: '#f7caca' }}
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
