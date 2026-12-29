'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Download,
  ExternalLink,
  History,
  Share2,
  X,
} from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { buildPacketMarkdown } from '@/lib/ai-project-mapper';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';
import type { ProjectPacket } from '@/types/workspace';

function downloadPacketDocument(packet: ProjectPacket) {
  const content = buildPacketMarkdown(packet);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${packet.packetCode}-v${packet.version}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ClientPacketsPage() {
  const live = isSupabaseConfigured();
  const { projects, sharePacketWithDeveloper } = useClientWorkspace();
  const [historyPacket, setHistoryPacket] = useState<ProjectPacket | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  function showToast(text: string, tone: 'ok' | 'err' = 'ok') {
    setToast({ tone, text });
    window.setTimeout(() => setToast(null), 3200);
  }

  async function handleShare(projectId: string, packetCode: string, assignedDeveloperId: string | null, assignedDeveloperName: string | null) {
    if (sharingId) return;
    if (!assignedDeveloperId) {
      showToast('Assign a developer to this project before sharing the packet.', 'err');
      return;
    }

    if (!live) {
      sharePacketWithDeveloper(projectId);
      showToast(`Shared ${packetCode} with ${assignedDeveloperName ?? 'assigned developer'}.`);
      return;
    }

    setSharingId(projectId);
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/share-packet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not share packet with the assigned developer.');
      }
      sharePacketWithDeveloper(projectId);
      showToast(`Shared ${packetCode} with ${assignedDeveloperName ?? 'assigned developer'}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not share packet.', 'err');
    } finally {
      setSharingId(null);
    }
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-[16px] overflow-hidden">
      <div className="shrink-0">
        <span className="text-[13px] text-[#7b8a96] tracking-[0.02em]">DELIVERABLES</span>
        <h1 className="mt-0.5 text-[24px] leading-tight font-semibold text-[#171d22]">
          Project Packets
        </h1>
        <p className="mt-1 text-[14.5px] text-[#4b5a66]">
          Access your structured, versioned, and verified project requirement packets.
        </p>
      </div>

      {toast && (
        <div
          role={toast.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-[12px] border px-4 py-2.5 text-[13.5px] font-medium flex items-center gap-2 ${
            toast.tone === 'err'
              ? 'border-[#f5332f]/50 bg-[#f5332f]/10 text-[#b91c1c]'
              : 'border-[#2fbf55]/50 bg-[#e6f9ed] text-[#15803d]'
          }`}
        >
          {toast.tone === 'err' && <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex-1 min-h-0 br-dash-panel p-3.5 sm:p-5 overflow-auto br-dash-scroll">
        {projects.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-[15px] font-semibold text-[#171d22]">No project packets yet</p>
            <p className="mt-1 text-[13.5px] text-[#4b5a66]">
              Create a project and finalize its clarification brief to generate your first packet.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[740px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#c3dceb] text-[14px] text-[#4b5a66]">
                <th className="pb-3 pr-4 font-normal">Project &amp; Packet</th>
                <th className="pb-3 pr-4 font-normal">Version</th>
                <th className="pb-3 pr-4 font-normal">Verification Status</th>
                <th className="pb-3 pr-4 font-normal">Generated</th>
                <th className="pb-3 pr-4 font-normal">Updated</th>
                <th className="pb-3 text-right font-normal">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#c3dceb] text-[14px]">
              {projects.map((project) => {
                const pkt = project.packet;
                const isSharing = sharingId === project.id;
                const canShare = Boolean(project.assignedDeveloperId) && (pkt.status === 'Verified' || pkt.status === 'Shared with Developer');
                return (
                  <tr key={pkt.id} className="hover:bg-[#0a73ff]/5 transition-colors">
                    <td className="py-4 pr-4">
                      <p className="font-semibold text-[#171d22]">{pkt.projectName}</p>
                      <p className="text-[12px] text-[#7b8a96] font-mono">{pkt.packetCode}</p>
                    </td>
                    <td className="py-4 pr-4 font-semibold text-[#171d22] tabular-nums">
                      v{pkt.version}
                    </td>
                    <td className="py-4 pr-4">
                      <StatusBadge label={pkt.status} />
                    </td>
                    <td className="py-4 pr-4 text-[#4b5a66] whitespace-nowrap">{pkt.generatedDate}</td>
                    <td className="py-4 pr-4 text-[#4b5a66] whitespace-nowrap">{pkt.lastUpdated}</td>
                    <td className="py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/client/projects/${project.id}?tab=packet`}
                          className="h-8 px-2.5 br-dash-outline-btn text-[12px] font-medium inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            downloadPacketDocument(pkt);
                            showToast(`Downloaded ${pkt.packetCode}-v${pkt.version}.md`);
                          }}
                          title="Export document"
                          aria-label={`Export ${pkt.packetCode}`}
                          className="h-8 px-2.5 br-dash-outline-btn text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export
                        </button>
                        <button
                          type="button"
                          disabled={isSharing || !canShare}
                          onClick={() =>
                            void handleShare(
                              project.id,
                              pkt.packetCode,
                              project.assignedDeveloperId,
                              project.assignedDeveloperName
                            )
                          }
                          title={
                            !project.assignedDeveloperId
                              ? 'Assign a developer before sharing'
                              : pkt.status !== 'Verified' && pkt.status !== 'Shared with Developer'
                                ? 'Finalize the brief before sharing'
                                : 'Share with developer'
                          }
                          aria-label={
                            !project.assignedDeveloperId
                              ? 'Assign a developer before sharing'
                              : 'Share with developer'
                          }
                          className="h-8 w-8 br-dash-outline-btn grid place-items-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {isSharing ? <ButtonSpinner className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryPacket(pkt)}
                          title="Version history"
                          aria-label={`View version history for ${pkt.packetCode}`}
                          className="h-8 w-8 br-dash-outline-btn grid place-items-center cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Version History Modal */}
      {historyPacket && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="packet-history-title"
          onClick={() => setHistoryPacket(null)}
          className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#0b2940]/35 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] br-dash-modal p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 id="packet-history-title" className="text-[17px] font-semibold text-[#171d22]">
                  Version History — {historyPacket.packetCode}
                </h2>
                <p className="text-[12.5px] text-[#4b5a66]">{historyPacket.projectName}</p>
              </div>
              <button
                type="button"
                aria-label="Close version history"
                onClick={() => setHistoryPacket(null)}
                className="w-8 h-8 rounded-[10px] grid place-items-center text-[#4b5a66] hover:bg-[#0a73ff]/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {historyPacket.versions.length === 0 ? (
              <p className="py-6 text-center text-[13.5px] text-[#4b5a66]">
                No saved versions yet. Versions are recorded when a project brief is finalized.
              </p>
            ) : (
              <div className="divide-y divide-[#c3dceb] max-h-[340px] overflow-y-auto br-dash-scroll">
                {[...historyPacket.versions].reverse().map((v) => (
                  <div key={v.version} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-[#171d22]">
                        Version v{v.version}
                      </span>
                      <span className="text-[12px] text-[#7b8a96]">{v.createdAt}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-[#4b5a66]">{v.note}</p>
                    <p className="mt-0.5 text-[11.5px] text-[#7b8a96]">By {v.author}</p>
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
