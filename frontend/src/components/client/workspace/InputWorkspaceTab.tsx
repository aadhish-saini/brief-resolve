'use client';

import React, { useRef, useState } from 'react';
import {
  FileText,
  Link2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ClientProject, ProjectInputDocument } from '@/types/workspace';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { mapAiApiProjectToClientProject, type AiClarifyApiProject } from '@/lib/ai-project-mapper';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';

interface InputWorkspaceTabProps {
  project: ClientProject;
  onGoToClarification: () => void;
  onReviseScope: () => void;
}

export function InputWorkspaceTab({
  project,
  onGoToClarification,
  onReviseScope,
}: InputWorkspaceTabProps) {
  const live = isSupabaseConfigured();
  const { saveProjectInputs, runMockAiAnalysis, addAiProject, user } = useClientWorkspace();

  const [description, setDescription] = useState(project.inputs.description);
  const [pastedConversation, setPastedConversation] = useState(
    project.inputs.pastedConversation
  );
  const [requirements, setRequirements] = useState(project.inputs.requirements);
  const [referenceLinks, setReferenceLinks] = useState<string[]>(project.inputs.referenceLinks);
  const [newLink, setNewLink] = useState('');
  const [documents, setDocuments] = useState<ProjectInputDocument[]>(project.inputs.documents);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (project.aiWorkflow?.persistedTo === 'supabase') {
    return <section className="br-dash-panel p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-slate-900">Current project request</h2>
        <button type="button" onClick={onReviseScope} className="br-dash-primary-btn min-h-10 px-4 text-sm font-semibold">Revise scope</button>
      </div>
      <p className="mt-2 text-sm text-slate-600">This is the source used for the current brief.</p>
      <blockquote className="mt-4 whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800">{project.aiWorkflow.source}</blockquote>
    </section>;
  }

  function handleSaveDraft() {
    if (savingDraft || analyzing) return;
    setSavingDraft(true);
    try {
      saveProjectInputs(project.id, {
        description,
        pastedConversation,
        requirements,
        referenceLinks,
        documents,
      });
      setSavedNotice('Draft saved.');
      window.setTimeout(() => setSavedNotice(null), 2400);
    } finally {
      window.setTimeout(() => setSavingDraft(false), 180);
    }
  }

  async function handleAnalyze() {
    if (analyzing || savingDraft) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      saveProjectInputs(project.id, {
        description,
        pastedConversation,
        requirements,
        referenceLinks,
        documents,
      });
      if (!live) {
        runMockAiAnalysis(project.id);
        onGoToClarification();
        return;
      }
      const source = [pastedConversation, requirements, description].map((s) => s.trim()).filter(Boolean).join('\n\n');
      if (source.length < 3) {
        setAnalysisError('Enter a project request before starting analysis.');
        return;
      }
      const response = await fetch('/api/ai/clarify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: project.name, source, mode: 'ai' }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok || !payload.project) {
        throw new Error(payload.error || 'Could not analyze this request.');
      }
      addAiProject(
        mapAiApiProjectToClientProject(payload.project as AiClarifyApiProject, {
          ownerId: payload.ownerId,
          actorName: user.fullName,
          persistedTo: 'supabase',
        })
      );
      onGoToClarification();
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Could not analyze this request.');
    } finally {
      setAnalyzing(false);
    }
  }

  function handleAddLink() {
    const trimmed = newLink.trim();
    if (!trimmed) return;
    setReferenceLinks((prev) => [...prev, trimmed]);
    setNewLink('');
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added: ProjectInputDocument[] = Array.from(files).map((file, idx) => ({
      id: `doc-${Date.now()}-${idx}`,
      name: file.name,
      type: file.name.split('.').pop()?.toUpperCase() || 'FILE',
      sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      uploadedAt: 'Just now',
    }));
    setDocuments((prev) => [...prev, ...added]);
    e.target.value = '';
  }

  return (
    <div className="br-dash-panel p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold text-[#171d22]">Input Workspace</h2>
          <p className="text-[13.5px] text-[#4b5a66]">
            Paste client conversations, requirements, documents, and reference links.
          </p>
        </div>
        {savedNotice && (
          <span className="text-[12.5px] font-medium text-[#15803d] bg-[#e6f9ed] border border-[#2fbf55]/50 px-3 py-1 rounded-full">
            {savedNotice}
          </span>
        )}
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#171d22] mb-1.5">
          Project Description
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Summarize what this project aims to achieve..."
          className="w-full br-dash-input px-3.5 py-2.5 text-[13.5px]"
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#171d22] mb-1.5">
          Pasted Client Conversation
        </label>
        <textarea
          rows={4}
          value={pastedConversation}
          onChange={(e) => setPastedConversation(e.target.value)}
          placeholder="Paste emails, WhatsApp chats, or Slack threads verbatim..."
          className="w-full br-dash-input px-3.5 py-2.5 text-[13.5px]"
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#171d22] mb-1.5">
          Initial Project Requirements
        </label>
        <textarea
          rows={4}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          placeholder="List any known requirements (one per line)..."
          className="w-full br-dash-input px-3.5 py-2.5 text-[13.5px]"
        />
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#171d22] mb-1.5">
          Documents (PDF, DOCX, TXT)
        </label>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,.txt"
          multiple
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full rounded-[12px] border border-dashed border-[#8da8ba] bg-[#e8f4fc]/70 hover:bg-[#d6ecfa] hover:border-[#0a73ff] py-5 px-4 flex flex-col items-center gap-1.5 text-[13px] text-[#4b5a66] transition-colors cursor-pointer"
        >
          <Upload className="w-5 h-5 text-[#0a73ff]" />
          <span className="font-medium text-[#171d22]">Click to attach PDF, DOCX, or TXT files</span>
          <span className="text-[12px] text-[#7b8a96]">File metadata stored locally in demo mode</span>
        </button>

        {documents.length > 0 && (
          <ul className="mt-3 flex flex-col gap-2">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-[#c3dceb] bg-[#e8f4fc] px-3.5 py-2 text-[13px]"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[#0a73ff] shrink-0" />
                  <span className="font-medium text-[#171d22] truncate">{doc.name}</span>
                  <span className="text-[11.5px] text-[#7b8a96] shrink-0">
                    {doc.type} · {doc.sizeLabel}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setDocuments((prev) => prev.filter((d) => d.id !== doc.id))}
                  className="text-[#7b8a96] hover:text-[#f5332f] cursor-pointer"
                  aria-label={`Remove ${doc.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label className="block text-[13px] font-semibold text-[#171d22] mb-1.5">
          Reference Links
        </label>
        <div className="flex gap-2">
          <input
            type="url"
            value={newLink}
            onChange={(e) => setNewLink(e.target.value)}
            placeholder="https://..."
            className="flex-1 h-10 br-dash-input px-3.5 text-[13.5px]"
          />
          <button
            type="button"
            onClick={handleAddLink}
            className="h-10 px-3.5 br-dash-outline-btn text-[13px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
        {referenceLinks.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {referenceLinks.map((link, idx) => (
              <li
                key={`${link}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#d3eafa] px-3 py-1 text-[12px] text-[#171d22]"
              >
                <Link2 className="w-3.5 h-3.5 text-[#0a73ff]" />
                <span className="max-w-[260px] truncate">{link}</span>
                <button
                  type="button"
                  onClick={() => setReferenceLinks((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#4b5a66] hover:text-[#f5332f] cursor-pointer"
                  aria-label="Remove link"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pt-4 border-t border-[#c3dceb] flex flex-wrap items-center justify-between gap-3">
        {analysisError ? (
          <p role="alert" className="text-[12.5px] font-medium text-[#b91c1c]">
            {analysisError}
          </p>
        ) : (
          <p className="text-[12px] text-[#4b5a66]">
            {live
              ? 'Uses the live BriefResolve /api/ai/clarify workflow.'
              : 'Demo preview mode uses local placeholder clarification questions.'}
          </p>
        )}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={savingDraft || analyzing}
            onClick={handleSaveDraft}
            className="h-10 min-w-[126px] px-4 br-dash-outline-btn text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-65"
          >
            {savingDraft ? <ButtonSpinner className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
          </button>
          <button
            type="button"
            disabled={analyzing || savingDraft}
            onClick={handleAnalyze}
            className="h-10 min-w-[156px] px-5 br-dash-primary-btn text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-65"
          >
            {analyzing ? <ButtonSpinner className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            <span>{analyzing ? 'Analyzing...' : 'Analyze with AI'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
