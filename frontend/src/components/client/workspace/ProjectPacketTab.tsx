'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Printer,
  Share2,
} from 'lucide-react';
import type { ClientProject } from '@/types/workspace';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AiReportView } from '@/components/client/ai-workflow/AiReportView';

export function ProjectPacketTab({ project, onClarify }: { project: ClientProject; onClarify: () => void }) {
  const { approvePacket, sharePacketWithDeveloper } = useClientWorkspace();
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  if (project.aiWorkflow?.report) {
    return <AiReportView project={project} />;
  }
  if (project.aiWorkflow) {
    return <section className="br-dash-panel p-6">
      <h2 className="text-xl font-semibold">The current brief needs clarification</h2>
      <p className="mt-2 text-sm text-slate-600">Review the remaining decisions to finalize this version.</p>
      <button type="button" className="mt-4 font-semibold text-blue-700 underline" onClick={onClarify}>Open clarification questions</button>
    </section>;
  }

  const pkt = project.packet;
  const s = pkt.sections;

  function handleApprove() {
    const res = approvePacket(project.id);
    if (!res.ok) {
      setFeedback({ tone: 'err', text: res.error ?? 'Cannot approve yet.' });
      return;
    }
    setFeedback({ tone: 'ok', text: `Packet ${pkt.packetCode} approved and marked Verified.` });
  }

  function handleExportMarkdown() {
    const text = `# ${pkt.projectName} — ${pkt.packetCode} (v${pkt.version})\n\nStatus: ${pkt.status}\n\n## 1. Project Overview\n${s.overview}\n\n## 2. Project Objectives\n${s.objectives.map((i) => `- ${i}`).join('\n') || '- Not specified'}\n\n## 3. Functional Requirements\n${s.functionalRequirements.map((i) => `- ${i}`).join('\n') || '- Not specified'}\n\n## 4. Non-Functional Requirements\n${s.nonFunctionalRequirements.map((i) => `- ${i}`).join('\n') || '- Not specified'}\n\n## 5. Project Scope\n${s.scope.map((i) => `- ${i}`).join('\n') || '- Not specified'}\n\n## 6. Deliverables\n${s.deliverables.map((i) => `- ${i}`).join('\n') || '- Not specified'}\n\n## 7. Technical Requirements\n${s.technicalRequirements.map((i) => `- ${i}`).join('\n') || '- Not specified'}\n\n## 8. Timeline\n${s.timeline}\n\n## 9. Budget\n${s.budget || 'Not provided'}\n\n## 10. Assumptions\n${s.assumptions.map((i) => `- ${i}`).join('\n') || '- None'}\n\n## 11. Dependencies\n${s.dependencies.map((i) => `- ${i}`).join('\n') || '- None'}\n\n## 12. Excluded or Deferred\n${s.constraints.map((i) => `- ${i}`).join('\n') || '- None'}\n\n## 13. Unresolved Questions\n${s.unresolvedQuestions.map((i) => `- ${i}`).join('\n') || '- None'}\n\n## 14. Client Approval\n${s.clientApprovalNote}\n`;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pkt.packetCode}-v${pkt.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const listBlock = (title: string, items: string[], emptyText: string) => (
    <div className="rounded-[12px] border border-[#c3dceb] bg-[#e6f3fc]/70 p-4">
      <h3 className="text-[13.5px] font-semibold text-[#171d22] mb-2">{title}</h3>
      {items.length === 0 ? (
        <p className="text-[13px] text-[#7b8a96] italic">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5 text-[13.5px] text-[#4b5a66]">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0a73ff] mt-2 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-[20px]">
      <div className="br-dash-panel p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[18px] font-semibold text-[#171d22]">
              {pkt.packetCode} · v{pkt.version}
            </h2>
            <StatusBadge label={pkt.status} />
          </div>
          <p className="mt-1 text-[13px] text-[#4b5a66]">
            Generated: {pkt.generatedDate} · Last updated: {pkt.lastUpdated}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3 br-dash-outline-btn text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="h-9 px-3 br-dash-outline-btn text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
          <button
            type="button"
            onClick={() => {
              sharePacketWithDeveloper(project.id);
              setFeedback({
                tone: 'ok',
                text: `Shared with ${project.assignedDeveloperName ?? 'assigned developer'} (demo).`,
              });
            }}
            className="h-9 px-3 rounded-[10px] border border-[#2fbf55] text-[#15803d] bg-[#e6f9ed] hover:bg-[#d3f4df] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          <button
            type="button"
            onClick={handleApprove}
            className="h-9 px-4 br-dash-primary-btn text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approve Project Packet
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-[12px] border px-4 py-3 flex items-start gap-2 text-[13px] ${
            feedback.tone === 'ok'
              ? 'border-[#2fbf55]/50 bg-[#e6f9ed] text-[#15803d]'
              : 'border-[#f5332f]/50 bg-[#f5332f]/10 text-[#b91c1c]'
          }`}
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <article className="br-dash-panel p-5 sm:p-7 flex flex-col gap-4">
        <div className="rounded-[12px] border border-[#c3dceb] bg-[#e6f3fc]/70 p-4">
          <h3 className="text-[13.5px] font-semibold text-[#171d22] mb-1.5">
            1. Project Overview
          </h3>
          <p className="text-[14px] leading-relaxed text-[#4b5a66]">{s.overview}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {listBlock('2. Project Objectives', s.objectives, 'No objectives defined yet.')}
          {listBlock(
            '3. Functional Requirements',
            s.functionalRequirements,
            'None confirmed yet.'
          )}
          {listBlock(
            '4. Non-Functional Requirements',
            s.nonFunctionalRequirements,
            'None specified yet.'
          )}
          {listBlock('5. Project Scope', s.scope, 'Scope not finalized yet.')}
          {listBlock('6. Deliverables', s.deliverables, 'No deliverables listed yet.')}
          {listBlock(
            '7. Technical Requirements',
            s.technicalRequirements,
            'Not specified yet.'
          )}

          <div className="rounded-[12px] border border-[#c3dceb] bg-[#e6f3fc]/70 p-4">
            <h3 className="text-[13.5px] font-semibold text-[#171d22] mb-1.5">8. Timeline</h3>
            <p className="text-[13.5px] text-[#4b5a66]">{s.timeline || 'Not specified'}</p>
          </div>

          <div className="rounded-[12px] border border-[#c3dceb] bg-[#e6f3fc]/70 p-4">
            <h3 className="text-[13.5px] font-semibold text-[#171d22] mb-1.5">
              9. Budget (if provided)
            </h3>
            <p className="text-[13.5px] text-[#4b5a66]">
              {s.budget || <span className="text-[#7b8a96] italic">Not provided by client</span>}
            </p>
          </div>

          {listBlock('10. Assumptions', s.assumptions, 'No assumptions recorded.')}
          {listBlock('11. Dependencies', s.dependencies, 'No dependencies recorded.')}
          {listBlock('12. Constraints', s.constraints, 'No constraints recorded.')}
          {listBlock(
            '13. Unresolved Questions',
            s.unresolvedQuestions,
            'All clarification questions resolved.'
          )}
        </div>

        <div className="rounded-[12px] border border-[#0a73ff]/35 bg-[#d3eafa] p-4">
          <h3 className="text-[13.5px] font-semibold text-[#171d22] mb-1">
            14. Client Approval
          </h3>
          <p className="text-[13.5px] text-[#171d22]">{s.clientApprovalNote}</p>
        </div>
      </article>
    </div>
  );
}
