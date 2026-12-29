'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';
import type { ClientProject } from '@/types/workspace';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AiClarifyView } from '@/components/client/ai-workflow/AiClarifyView';

interface AIClarificationTabProps {
  project: ClientProject;
  onGoToPacket: () => void;
}

export function AIClarificationTab({
  project,
  onGoToPacket,
}: AIClarificationTabProps) {
  const live = isSupabaseConfigured();
  const { answerClarification, runMockAiAnalysis } = useClientWorkspace();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  if (project.aiWorkflow) {
    return <AiClarifyView project={project} onReportSaved={onGoToPacket} />;
  }

  const total = project.clarifications.length;
  const resolved = project.clarifications.filter((q) => q.status !== 'Pending').length;
  const progressPct = total > 0 ? Math.round((resolved / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-[20px]">
      <div className="br-dash-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0a73ff]" />
            <h2 className="text-[16px] font-semibold text-[#171d22]">
              AI Clarification Session (Demo Preview)
            </h2>
          </div>
          <p className="mt-1 text-[13.5px] text-[#4b5a66]">
            Questions target missing, ambiguous, or conflicting details found in your project inputs.
          </p>
          {total > 0 && (
            <div className="mt-3 max-w-md">
              <div className="flex justify-between text-[12.5px] text-[#4b5a66] mb-1">
                <span>
                  {resolved} of {total} resolved
                </span>
                <span className="font-semibold text-[#171d22] tabular-nums">{progressPct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#c3dceb] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0a73ff] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onGoToPacket}
          className="self-start sm:self-center h-9 px-4 br-dash-outline-btn text-[13px] font-medium cursor-pointer"
        >
          View Project Packet
        </button>
      </div>

      {total === 0 ? (
        <div className="br-dash-panel border border-dashed border-[#a9cbe0] p-10 text-center">
          <MessageSquareText className="w-7 h-7 text-[#7b8a96] mx-auto mb-2" />
          <p className="text-[15px] font-semibold text-[#171d22]">No clarification session yet</p>
          <p className="text-[13.5px] text-[#4b5a66] mt-1">
            {live
              ? 'Open the Input Workspace and submit your project request to start clarification through the BriefResolve API.'
              : 'Click Analyze with AI from your Input Workspace to extract demo clarification questions.'}
          </p>
          {!live && (
            <button
              type="button"
              onClick={() => runMockAiAnalysis(project.id)}
              className="mt-4 h-9 px-4 br-dash-primary-btn text-[13px] font-medium cursor-pointer"
            >
              Run Demo Analysis
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {project.clarifications.map((q) => {
            const draftVal = drafts[q.id] ?? q.answer ?? '';
            return (
              <article key={q.id} className="br-dash-panel p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {q.category === 'missing' && (
                    <span className="inline-flex items-center gap-1 rounded-[8px] border border-[#f5332f] text-[#f5332f] px-2.5 py-0.5 text-[11.5px] font-medium">
                      <AlertCircle className="w-3 h-3" /> Missing info
                    </span>
                  )}
                  {q.category === 'ambiguous' && (
                    <span className="inline-flex items-center gap-1 rounded-[8px] border border-[#d97706] text-[#b45309] px-2.5 py-0.5 text-[11.5px] font-medium">
                      <AlertTriangle className="w-3 h-3" /> Ambiguous
                    </span>
                  )}
                  {q.category === 'conflicting' && (
                    <span className="inline-flex items-center gap-1 rounded-[8px] border border-[#f5332f] text-[#f5332f] px-2.5 py-0.5 text-[11.5px] font-medium">
                      <AlertCircle className="w-3 h-3" /> Conflicting
                    </span>
                  )}
                  <StatusBadge label={q.priority} />
                  <StatusBadge label={q.status} />
                </div>

                <h3 className="text-[15.5px] font-semibold text-[#171d22]">{q.question}</h3>
                <p className="text-[13.5px] text-[#4b5a66]">
                  <strong className="text-[#171d22]">Why this matters:</strong> {q.whyNeeded}
                </p>

                {q.sourceExcerpt && (
                  <blockquote className="rounded-[10px] border-l-2 border-[#0a73ff] bg-[#e6f3fc] px-3.5 py-2 text-[12.5px] text-[#4b5a66]">
                    Source excerpt: &ldquo;{q.sourceExcerpt}&rdquo;
                  </blockquote>
                )}

                {q.status === 'Answered' && q.answer ? (
                  <div className="rounded-[10px] bg-[#e6f9ed] border border-[#2fbf55]/50 px-3.5 py-2.5 text-[13px] text-[#14532d] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2fbf55] mt-0.5 shrink-0" />
                    <span>{q.answer}</span>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={draftVal}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Type your response to update requirements..."
                      className="flex-1 h-10 br-dash-input px-3.5 text-[13.5px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!draftVal.trim()) return;
                        answerClarification(project.id, q.id, draftVal, 'Answered');
                      }}
                      className="h-10 px-4 br-dash-primary-btn text-[13px] font-medium cursor-pointer"
                    >
                      Save Answer
                    </button>
                    <button
                      type="button"
                      onClick={() => answerClarification(project.id, q.id, '', 'Skipped')}
                      className="h-10 px-3.5 br-dash-outline-btn text-[13px] font-medium cursor-pointer"
                    >
                      Skip
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
