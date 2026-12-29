'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  History,
  X,
} from 'lucide-react';
import { buildPacketMarkdown } from '@/lib/ai-project-mapper';
import { ListSkeleton } from '@/components/ui/LoadingPrimitives';
import type { AiWorkflowReport, PacketStatus, ProjectPacket } from '@/types/workspace';

interface PacketVersionRow {
  version: number;
  summaryNote: string;
  author: string;
  createdAt: string;
  overview: string;
  objectives: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  scope: string[];
  deliverables: string[];
  technicalRequirements: string[];
  timeline: string;
  budget: string;
  assumptions: string[];
  dependencies: string[];
  constraints: string[];
  unresolvedQuestions: string[];
}

interface DeveloperPacketItem {
  projectId: string;
  projectName: string;
  projectStatus: string;
  clientName: string;
  packetId: string | null;
  packetCode: string;
  status: PacketStatus;
  version: number;
  sharedWithDeveloper: boolean;
  updatedAt: string;
  generatedAt: string;
  briefRevision: number | null;
  sourceRequest: string;
  report: AiWorkflowReport | null;
  versions: PacketVersionRow[];
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function toExportPacket(item: DeveloperPacketItem): ProjectPacket {
  const included = item.report
    ? item.report.decisions.filter((d) => d.answer === 'yes').map((d) => d.scope)
    : item.versions[0]?.functionalRequirements || [];
  const excluded = item.report
    ? item.report.decisions.filter((d) => d.answer === 'no').map((d) => d.scope)
    : item.versions[0]?.constraints || [];
  const latest = item.versions[0];

  return {
    id: item.packetId || `pkt-${item.projectId}`,
    packetCode: item.packetCode,
    projectId: item.projectId,
    projectName: item.projectName,
    generatedDate: formatDate(item.generatedAt),
    lastUpdated: formatDate(item.updatedAt),
    status: item.status,
    version: item.version,
    sharedWithDeveloper: item.sharedWithDeveloper,
    sections: {
      overview: item.report
        ? `Project report generated from ${item.report.decisions.length} clarification decisions.`
        : latest?.overview || item.sourceRequest,
      objectives: item.report ? item.report.confirmed.map((c) => c.title) : latest?.objectives || [],
      functionalRequirements: included,
      nonFunctionalRequirements: latest?.nonFunctionalRequirements || [],
      scope: included,
      deliverables: included,
      technicalRequirements: item.report ? item.report.skills : latest?.technicalRequirements || [],
      timeline: latest?.timeline || 'To be confirmed',
      budget: latest?.budget || '',
      assumptions: item.report ? item.report.assumptions : latest?.assumptions || [],
      dependencies: latest?.dependencies || [],
      constraints: excluded,
      unresolvedQuestions: item.report ? [] : latest?.unresolvedQuestions || [],
      clientApprovalNote: item.report ? `Finalized by ${item.clientName}` : 'Pending client finalization',
    },
    versions: [],
  };
}

export default function DeveloperPacketsPage() {
  const [packets, setPackets] = useState<DeveloperPacketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<DeveloperPacketItem | null>(null);
  const [historyItem, setHistoryItem] = useState<DeveloperPacketItem | null>(null);

  const loadPackets = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/developer/packets', { cache: 'no-store', signal });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        packets?: DeveloperPacketItem[];
      };
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not load project packets.');
      }
      if (!signal?.aborted) {
        setPackets(Array.isArray(payload.packets) ? payload.packets : []);
      }
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : 'Could not load project packets.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadPackets(controller.signal);
    return () => controller.abort();
  }, [loadPackets]);

  function handleExport(item: DeveloperPacketItem) {
    const md = buildPacketMarkdown(toExportPacket(item));
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.packetCode}-v${item.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-4 overflow-hidden">
      <div className="shrink-0">
        <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
          Project Packets
        </h1>
        <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
          Structured, versioned project briefs from your assigned projects.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="shrink-0 rounded-[12px] border border-[#f5332f]/50 bg-[#fdf0f2] px-4 py-3 text-[13px] text-[#b91c1c] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto dev-scroll pr-1 pb-4">
        {loading ? (
          <div className="dev-box p-5">
            <ListSkeleton rows={4} />
          </div>
        ) : packets.length === 0 ? (
          <div className="dev-box border border-dashed border-[#c3dceb] p-12 text-center">
            <FileText className="w-8 h-8 text-[#667085] mx-auto mb-2" />
            <h2 className="text-[15.5px] font-semibold text-[#101828]">
              No project packets yet
            </h2>
            <p className="mt-1 text-[13.5px] text-[#475467]">
              Once you accept a project invitation, its client-generated brief and version history
              will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {packets.map((item) => (
              <article
                key={item.projectId}
                className="dev-box p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] font-bold text-[#101828]">{item.projectName}</h2>
                    <span className="font-mono text-[11.5px] text-[#475467] bg-[#f2f4f7] px-2 py-0.5 rounded">
                      {item.packetCode} · v{item.version}
                    </span>
                    <span className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[11px] font-semibold">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-[#667085]">
                    Client: <strong className="text-[#344054]">{item.clientName}</strong> · Updated{' '}
                    {formatDate(item.updatedAt)} · {item.versions.length}{' '}
                    {item.versions.length === 1 ? 'saved version' : 'saved versions'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="dev-btn dev-blue h-9 px-3.5 text-[12.5px] font-medium cursor-pointer"
                  >
                    Review Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport(item)}
                    aria-label={`Export ${item.packetCode} as Markdown`}
                    className="dev-btn dev-soft h-9 px-3 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryItem(item)}
                    aria-label={`View version history for ${item.packetCode}`}
                    className="dev-btn dev-soft h-9 w-9 grid place-items-center cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    href={`/developer/projects/${item.projectId}?tab=brief`}
                    className="dev-btn dev-soft h-9 px-3 text-[12.5px] font-medium inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Project
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Packet Detail Review Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-packet-review-title"
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#0b2940]/35 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[740px] max-h-[85vh] overflow-y-auto dev-scroll rounded-[18px] bg-white border border-[#dbe8f6] p-5 sm:p-6 shadow-xl flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="dev-packet-review-title" className="text-[18px] font-bold text-[#101828]">
                  {selected.projectName} — {selected.packetCode} (v{selected.version})
                </h2>
                <p className="text-[13px] text-[#475467]">
                  Client: {selected.clientName} · Status: {selected.status}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close packet review"
                onClick={() => setSelected(null)}
                className="dev-btn w-8 h-8 grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selected.report ? (
              <>
                <section className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4">
                  <h3 className="text-[13.5px] font-bold text-[#101828] mb-2">
                    Confirmed Requirements
                  </h3>
                  <ul className="space-y-2 text-[13px] text-[#344054]">
                    {selected.report.confirmed.map((req, idx) => (
                      <li key={idx}>
                        <strong className="text-[#101828]">{req.title}</strong>
                        <p className="text-[#475467] mt-0.5">&ldquo;{req.evidence}&rdquo;</p>
                      </li>
                    ))}
                  </ul>
                </section>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <section className="rounded-[12px] border border-[#dbe8f6] bg-[#e6f9ed]/60 p-4">
                    <h3 className="text-[13.5px] font-bold text-[#14532d] mb-2">Included Scope</h3>
                    <ul className="space-y-1.5 text-[13px] text-[#14532d]">
                      {selected.report.decisions
                        .filter((d) => d.answer === 'yes')
                        .map((d, i) => (
                          <li key={i}>• {d.scope}</li>
                        ))}
                    </ul>
                  </section>
                  <section className="rounded-[12px] border border-[#dbe8f6] bg-[#fdf0f2]/60 p-4">
                    <h3 className="text-[13.5px] font-bold text-[#9f1239] mb-2">
                      Excluded or Deferred
                    </h3>
                    <ul className="space-y-1.5 text-[13px] text-[#9f1239]">
                      {selected.report.decisions
                        .filter((d) => d.answer === 'no')
                        .map((d, i) => (
                          <li key={i}>• {d.scope}</li>
                        ))}
                    </ul>
                  </section>
                </div>

                {selected.report.skills.length > 0 && (
                  <section className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4">
                    <h3 className="text-[13.5px] font-bold text-[#101828] mb-2">Skills Needed</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.report.skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[12px] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <section className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4">
                <h3 className="text-[13.5px] font-bold text-[#101828] mb-1.5">Original Request</h3>
                <p className="text-[13px] text-[#344054] whitespace-pre-wrap">
                  {selected.sourceRequest || 'No project brief has been finalized yet.'}
                </p>
              </section>
            )}
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {historyItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-packet-history-title"
          onClick={() => setHistoryItem(null)}
          className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#0b2940]/35 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] rounded-[18px] bg-white border border-[#dbe8f6] p-5 sm:p-6 shadow-xl"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 id="dev-packet-history-title" className="text-[17px] font-bold text-[#101828]">
                  Version History — {historyItem.packetCode}
                </h2>
                <p className="text-[12.5px] text-[#475467]">{historyItem.projectName}</p>
              </div>
              <button
                type="button"
                aria-label="Close version history"
                onClick={() => setHistoryItem(null)}
                className="dev-btn w-8 h-8 grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {historyItem.versions.length === 0 ? (
              <p className="py-6 text-center text-[13.5px] text-[#475467]">
                No saved versions yet. Versions appear once the client finalizes a brief.
              </p>
            ) : (
              <div className="divide-y divide-[#dbe8f6] max-h-[360px] overflow-y-auto dev-scroll">
                {historyItem.versions.map((v) => (
                  <div key={v.version} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-[#101828]">
                        Version v{v.version}
                      </span>
                      <span className="text-[12px] text-[#667085]">{formatDate(v.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-[#475467]">{v.summaryNote}</p>
                    <p className="mt-0.5 text-[11.5px] text-[#667085]">By {v.author}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
