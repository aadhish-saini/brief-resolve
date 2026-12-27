'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, GitCompareArrows, LoaderCircle } from 'lucide-react';
import type { AiClarifyApiProject } from '@/lib/ai-project-mapper';

type ScopeDiff = {
  changes: Array<{ kind: 'added' | 'removed' | 'changed' | 'contradicted'; before: string | null; after: string | null }>;
  retained: Array<{ question: string; answer: 'yes' | 'no' }>;
  reopened: Array<{ question: string; previousAnswer: 'yes' | 'no'; nextQuestion: string | null }>;
};
type ScopeRevision = { revision: number; created_at: string; diff: ScopeDiff };
type ScopeResponse = { project: AiClarifyApiProject; revisions: ScopeRevision[]; error?: string };

const changeLabels = { added: 'Added', removed: 'Removed', changed: 'Changed', contradicted: 'Contradicted' };

export function ScopeRevisionPanel({ projectId, onUpdated, onClarify }: {
  projectId: string;
  onUpdated: (project: AiClarifyApiProject) => void;
  onClarify: () => void;
}) {
  const endpoint = `/api/ai/clarify/${encodeURIComponent(projectId)}/scope`;
  const [data, setData] = useState<ScopeResponse | null>(null);
  const [source, setSource] = useState('');
  const [mode, setMode] = useState<'standard' | 'ai'>('standard');
  const [aiAvailable, setAiAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [requiresReload, setRequiresReload] = useState(false);
  const [unsavedDraft, setUnsavedDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([
      fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(async response => {
        const value = await response.json();
        if (!response.ok) throw new Error(value.error || 'The scope tracker could not be opened.');
        return value as ScopeResponse;
      }),
      fetch('/api/ai/clarify', { cache: 'no-store', signal: controller.signal }).then(response => response.ok ? response.json() : null).catch(() => null),
    ]).then(([value, availability]) => {
      if (controller.signal.aborted) return;
      const allowAi = Boolean(availability?.aiAvailable);
      setData(value);
      setSource(value.project.source);
      setAiAvailable(allowAi);
      setMode(allowAi ? value.project.analysis.mode : 'standard');
      setRequiresReload(false);
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, retry]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || busy || loading || requiresReload) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: data.project.rev, source, mode }) });
      const next = await response.json();
      if (response.status === 409) setRequiresReload(true);
      if (!response.ok) throw new Error(next.error || 'Could not save the scope revision.');
      setData(next);
      setSource(next.project.source);
      setUnsavedDraft(null);
      onUpdated(next.project);
      setNotice('Scope revision saved. Review the updated decisions before finalizing the brief.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your revision. Your edits are still here.');
    } finally { setBusy(false); }
  }

  function reloadSavedScope() {
    if (busy || loading) return;
    if (data && source !== data.project.source) setUnsavedDraft(source);
    setNotice('');
    setRetry(value => value + 1);
  }

  const latest = data?.revisions[0];
  return <section className="br-dash-panel grid gap-5 p-5 sm:p-6">
    <div className="flex items-start gap-3">
      <GitCompareArrows className="mt-1 shrink-0 text-blue-700" size={22} aria-hidden />
      <div><h2 className="text-xl font-semibold text-slate-900">Scope change tracker</h2>
<<<<<<< HEAD
        <p className="mt-1 text-sm text-slate-600">Update the original request and see which decisions need another look. Automatic change grouping uses deterministic keyword and text-overlap rules — always review the diff before finalizing.</p></div>
=======
        <p className="mt-1 text-sm text-slate-600">Update the original request and see which decisions need another look.</p></div>
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
    </div>
    {loading && <p role="status" className="text-sm text-slate-600">Loading scope history…</p>}
    {error && <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
      {error} <button type="button" disabled={busy || loading} className="ml-2 font-semibold underline disabled:opacity-50" onClick={reloadSavedScope}>Reload saved scope</button>
    </div>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}
    {unsavedDraft !== null && !loading && !requiresReload && !error && (
      <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <p role="status">The editor shows the saved request. Review it before restoring your unsaved edits.</p>
        <button type="button" disabled={busy} className="mt-1 min-h-11 font-semibold underline"
          onClick={() => { setSource(unsavedDraft); setUnsavedDraft(null); }}>Restore my edits</button>
      </div>
    )}
    {data && <form onSubmit={save} className="grid gap-3">
      <label htmlFor="scope-source" className="text-sm font-semibold text-slate-900">Revised project request</label>
      <textarea id="scope-source" rows={6} minLength={3} maxLength={6000} required disabled={busy || loading} value={source}
        onChange={event => setSource(event.target.value)} className="w-full resize-y rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="grid gap-1 text-xs font-medium text-slate-600">Analysis method
          <select value={mode} onChange={event => setMode(event.target.value as 'standard' | 'ai')} disabled={busy || loading}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
            <option value="standard">Standard questions</option><option value="ai" disabled={!aiAvailable}>AI analysis</option>
          </select>
        </label>
        <button className="br-dash-primary-btn inline-flex min-h-10 items-center gap-2 px-4 text-sm font-semibold disabled:opacity-50" type="submit"
          disabled={busy || loading || requiresReload || (source.trim() === data.project.source && mode === data.project.analysis.mode)}>
          {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden />}{busy ? 'Checking scope…' : 'Save scope revision'}
        </button>
      </div>
    </form>}
    {data && !latest && <p className="border-t border-slate-200 pt-4 text-sm text-slate-600">Your first saved revision will appear here.</p>}
    {latest && <div className="grid gap-3 border-t border-slate-200 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold text-slate-900">Revision history</h3>
        {!data?.project.report && <button className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline" onClick={onClarify}>Review clarification decisions <ArrowRight size={15} aria-hidden /></button>}
      </div>
      {data?.revisions.map((revision, index) => <details key={revision.revision} open={index === 0 || undefined} className="rounded-xl border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-900">Revision {revision.revision} · {revision.diff.changes.length} changes · {revision.diff.retained.length} kept · {revision.diff.reopened.length} affected</summary>
        <div className="mt-4 grid gap-3">
          {revision.diff.changes.map((change, changeIndex) => <article key={changeIndex} className="rounded-lg bg-slate-50 p-3 text-sm">
            <strong className={change.kind === 'contradicted' || change.kind === 'removed' ? 'text-rose-800' : 'text-slate-900'}>{changeLabels[change.kind]}</strong>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {change.before && <p className="min-w-0 break-words text-slate-600"><span className="block text-xs font-semibold">Before</span>“{change.before}”</p>}
              {change.after && <p className="min-w-0 break-words text-slate-800"><span className="block text-xs font-semibold">After</span>“{change.after}”</p>}
            </div>
          </article>)}
          {revision.diff.changes.length === 0 && <p className="text-sm text-slate-600">The confirmed requirements stayed the same.</p>}
          {revision.diff.reopened.length > 0 && <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><h4 className="font-semibold">Prior decisions affected</h4>
            <ul className="mt-2 space-y-2">{revision.diff.reopened.map((item, row) => <li key={row}>
              <p>{item.question} <span className="font-medium">Previous answer: {item.previousAnswer}.</span></p>
              <p>{item.nextQuestion ? `Reopened as “${item.nextQuestion}”` : 'Retired because the revised brief no longer asks this question.'}</p>
            </li>)}</ul>
          </div>}
          {revision.diff.retained.length > 0 && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950"><h4 className="font-semibold">Answers kept</h4>
            <ul className="mt-2 space-y-1">{revision.diff.retained.map((item, row) => <li key={row}>{item.question} <strong>{item.answer === 'yes' ? 'Yes' : 'No'}</strong></li>)}</ul>
          </div>}
        </div>
      </details>)}
    </div>}
  </section>;
}
