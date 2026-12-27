'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, Sparkles, TriangleAlert, X } from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { aiQuestionCount, projectRequestLength } from '@/lib/model.mjs';
import { mapAiApiProjectToClientProject, type AiClarifyApiProject } from '@/lib/ai-project-mapper';
import './ai-workflow/ai-workflow.css';

export function CreateProjectModal() {
  const router = useRouter();
  const { user, isCreateModalOpen, closeCreateModal, addAiProject } = useClientWorkspace();

  const [title, setTitle] = useState('');
  const [source, setSource] = useState('');
  const [preferredMethod, setMethod] = useState<'ai' | 'standard'>('ai');
  const [aiAvailable, setAiAvailable] = useState(true);
  const [checkingAi, setCheckingAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const creation = useRef<{ input: string; key: string } | null>(null);

  useEffect(() => {
    if (!isCreateModalOpen) return;
    let cancelled = false;
    setCheckingAi(true);
    fetch('/api/ai/clarify', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const available = Boolean(data.aiAvailable);
        setAiAvailable(available);
        if (!available) setMethod('standard');
      })
      .catch(() => {
        // Keep current selection; server reports exact status on submit
      })
      .finally(() => {
        if (!cancelled) setCheckingAi(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isCreateModalOpen]);

  if (!isCreateModalOpen) return null;

  const method = aiAvailable ? preferredMethod : 'standard';

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (source.trim().length < projectRequestLength.min) {
      setError('Enter a short phrase describing the project.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const input = JSON.stringify({ title: title.trim(), source: source.trim(), mode: method });
      if (creation.current?.input !== input) creation.current = { input, key: crypto.randomUUID() };
      const res = await fetch('/api/ai/clarify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': creation.current.key },
        body: input,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.project) {
        const wait = Number(res.headers.get('Retry-After'));
        let msg = data.error || 'Could not analyze your project request. Please try again.';
        if (res.status === 429 && wait > 0) msg += ` Retry in about ${wait} seconds.`;
        setError(msg);
        return;
      }

      const apiProj = data.project as AiClarifyApiProject;
      const clientProject = mapAiApiProjectToClientProject(apiProj, {
        ownerId: data.ownerId,
        actorName: user.fullName,
        persistedTo: data.persistedTo === 'supabase' ? 'supabase' : 'local',
      });

      addAiProject(clientProject);
      creation.current = null;
      setTitle('');
      setSource('');
      setError(null);
      closeCreateModal();
      // Immediately open the AI clarification questions for THIS exact newly created project
      router.push(`/client/projects/${encodeURIComponent(clientProject.id)}?tab=clarification`);
    } catch {
      setError('Could not connect to BriefResolve AI. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
      onClick={() => {
        if (!busy) closeCreateModal();
      }}
      className="fixed inset-0 z-[900] flex items-center justify-center p-3 sm:p-4 bg-[#0b2940]/35 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="br-ai-flow w-full max-w-[660px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto br-dash-scroll"
      >
        <section className="panel" style={{ padding: '20px 24px', position: 'relative' }}>
          <button
            type="button"
            onClick={closeCreateModal}
            disabled={busy}
            aria-label="Close modal"
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              width: 32,
              height: 32,
              borderRadius: 10,
              display: 'grid',
              placeItems: 'center',
              border: 0,
              background: 'transparent',
              color: '#4b5a66',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>

          <div
            className="section-heading"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 14,
              paddingRight: 36,
            }}
          >
            <span className="feature-icon">
              <Sparkles size={20} />
            </span>
            <div>
              <h2 id="create-project-title" style={{ margin: 0, fontSize: 22, lineHeight: 1.2 }}>
                Define your project
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: 13 }}>
                Describe what you want built. We’ll turn the gaps into decisions you can answer.
              </p>
            </div>
          </div>

          <form className="intake-form" onSubmit={handleSubmit} aria-busy={busy}>
            <label className="field">
              Project name <span className="optional">Optional</span>
              <input
                value={title}
                maxLength={90}
                onChange={(e) => setTitle(e.target.value)}
                disabled={busy}
                placeholder="e.g. Bakery ordering website"
              />
            </label>

            <label className="field">
              Project request
              <textarea
                required
                minLength={projectRequestLength.min}
                maxLength={projectRequestLength.max}
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  setError(null);
                }}
                rows={4}
                placeholder="Start with a short project idea or paste a longer request."
                disabled={busy}
              />
            </label>

            <div className="intake-meta">
              <small>
                {source.length.toLocaleString()} / {projectRequestLength.max.toLocaleString()}
              </small>
            </div>

            <fieldset className="method-box" disabled={busy || checkingAi}>
              <legend>Clarification method</legend>
              <label>
                <input
                  type="radio"
                  name="analysis-method"
                  checked={method === 'ai'}
                  disabled={!aiAvailable}
                  onChange={() => setMethod('ai')}
                />
                <span>
                  <strong>AI analysis</strong>
                  <small>
                    {aiAvailable
                      ? `Generate ${aiQuestionCount.min}–${aiQuestionCount.max} questions from your request.`
                      : 'AI analysis is currently unavailable (configure GEMINI_API_KEY).'}
                  </small>
                </span>
              </label>
              <label>
                <input
                  type="radio"
                  name="analysis-method"
                  checked={method === 'standard'}
                  onChange={() => setMethod('standard')}
                />
                <span>
                  <strong>Standard questions</strong>
                  <small>Use a shorter rules-based checklist.</small>
                </span>
              </label>
            </fieldset>

            {error && (
              <div className="error" role="alert">
                <TriangleAlert size={17} />
                <span>{error}</span>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', width: '100%', paddingTop: 4 }}>
              <button
                type="button"
                className="button button-secondary"
                onClick={closeCreateModal}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={busy || source.trim().length < projectRequestLength.min}
              >
                {busy ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={17} />}
                {busy
                  ? 'Preparing your questions…'
                  : method === 'ai'
                    ? 'Ask AI to clarify'
                    : 'Start clarification'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
