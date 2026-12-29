'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Flag, LoaderCircle } from 'lucide-react';

type Requirement = { title: string; evidence: string; acceptance?: string; explanation?: string };
type Blocker = { id: string; brief_revision?: number; requirement: Requirement; question: string; decision: 'yes' | 'no' | null;
  resolution: string | null; created_at?: string | null; resolved_at: string | null };
type Review = {
  assigned: boolean;
  projectStatus?: string;
  revision: number | null;
  finalized: boolean;
  openBlockerCount?: number;
  kickoffReady?: boolean;
  requirements: Requirement[];
  blockers: Blocker[];
};

const formatDateTime = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

export function KickoffReviewPanel({ projectId, role, onResolved }: { projectId: string; role: 'client' | 'developer'; onResolved?: () => void }) {
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/kickoff`;
  const [review, setReview] = useState<Review | null>(null);
  const [selection, setSelection] = useState<{ index: string; revision: number | null } | null>(null);
  const [question, setQuestion] = useState('');
  const [explanation, setExplanation] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { decision: string; resolution: string }>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestKey = useRef<{ signature: string; id: string } | null>(null);
  const requirement = selection && selection.revision === review?.revision ? selection.index : '';

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(async res => {
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Could not open kickoff review.');
      if (!controller.signal.aborted) setReview(payload);
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, refresh]);

  async function write(method: 'POST' | 'PATCH', body: object) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Could not save. Please try again.');
      setNotice(method === 'POST' ? 'Blocker sent to the client.' : 'Decision saved to the project brief.');
      setRefresh(value => value + 1);
      return true;
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save. Please try again.'); return false; }
    finally { setBusy(false); }
  }

  async function flag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!review?.revision || busy || loading || requirement === '') return;
    const trimmedQuestion = question.trim();
    const trimmedExplanation = explanation.trim();
    const payload = trimmedExplanation
      ? { revision: review.revision, requirement: Number(requirement), question: trimmedQuestion, explanation: trimmedExplanation }
      : { revision: review.revision, requirement: Number(requirement), question: trimmedQuestion };
    const signature = JSON.stringify([review.revision, requirement, trimmedQuestion, trimmedExplanation]);
    if (requestKey.current?.signature !== signature) requestKey.current = { signature, id: crypto.randomUUID() };
    if (await write('POST', { ...payload, requestId: requestKey.current.id })) {
      setQuestion('');
      setExplanation('');
      setSelection(null);
      requestKey.current = null;
    }
  }

  async function resolve(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (busy || loading) return;
    const draft = drafts[id];
    if (draft && await write('PATCH', { id, decision: draft.decision, resolution: draft.resolution.trim() })) onResolved?.();
  }

  async function startKickoff() {
    if (busy || loading || !review?.kickoffReady) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(endpoint, { method: 'PUT' });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Kickoff is currently blocked.');
      setNotice('Kickoff confirmed. Project is now In Progress.');
      setRefresh(value => value + 1);
      onResolved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kickoff could not be started.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
    <div className="mb-5 flex items-start gap-3"><Flag size={21} className="mt-1 shrink-0 text-blue-700" aria-hidden />
      <div><h2 className="text-xl font-semibold text-slate-900">Kickoff review</h2>
        <p className="mt-1 text-sm text-slate-600">Resolve requirement-level blockers before work starts.</p></div></div>
    {review?.assigned && review.finalized && <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-sm ${
      review.projectStatus === 'in_progress' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' :
      (review.openBlockerCount ?? 0) > 0 ? 'border-amber-200 bg-amber-50 text-amber-950' :
      'border-blue-200 bg-blue-50 text-blue-950'
    }`}>
      <span>{review.projectStatus === 'in_progress'
        ? 'Kickoff started — all required decisions are recorded.'
        : (review.openBlockerCount ?? 0) > 0
        ? `Kickoff blocked — ${review.openBlockerCount} open ${review.openBlockerCount === 1 ? 'blocker' : 'blockers'} must be resolved first.`
        : 'Ready for kickoff — brief is finalized with zero open blockers.'}</span>
      {review.projectStatus !== 'in_progress' && (
        <button type="button" onClick={startKickoff} disabled={busy || loading || !review.kickoffReady}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {busy && <LoaderCircle size={14} className="animate-spin" aria-hidden />}Start kickoff
        </button>
      )}
    </div>}
    {loading && <p role="status" className="mb-3 text-sm text-slate-600">Loading kickoff review…</p>}
    {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error} <button type="button" className="ml-2 font-semibold underline" onClick={() => { setError(''); setRefresh(value => value + 1); }}>Reload</button></p>}
    {notice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {review && !review.assigned && <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">Kickoff review opens after a developer accepts the project.</p>}
    {review?.assigned && !review.finalized && <p className="mb-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-950">Finalize the current scope before recording kickoff decisions.</p>}
    {role === 'developer' && review?.finalized && review.requirements.length > 0 && <form onSubmit={flag} className="mb-5 grid gap-3 rounded-xl bg-slate-50 p-4">
      <label className="grid gap-1 text-sm font-semibold">Requirement
        <select value={requirement} onChange={event => setSelection({ index: event.target.value, revision: review.revision })} disabled={busy || loading} required className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal">
          <option value="">Select a requirement</option>{review.requirements.map((item, index) => <option key={index} value={index}>{item.title} · {item.evidence.slice(0, 72)}</option>)}
        </select>
      </label>
      {requirement !== '' && <blockquote className="border-l-2 border-blue-300 pl-3 text-sm text-slate-700">{review.requirements[Number(requirement)]?.evidence}</blockquote>}
      <label className="grid gap-1 text-sm font-semibold">Yes or no question
        <textarea rows={2} required minLength={5} maxLength={350} placeholder="Should same-day pickup have a cutoff time?" value={question} onChange={event => setQuestion(event.target.value)} className="rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Why this blocks kickoff <span className="font-normal text-slate-500">(optional)</span>
        <textarea rows={2} maxLength={500} placeholder="The pickup workflow does not specify a cutoff time for same-day pickup." value={explanation} onChange={event => setExplanation(event.target.value)} className="rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal" />
      </label>
      <button type="submit" disabled={busy || loading || requirement === ''} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50">
        {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden />}Send blocker
      </button>
    </form>}
    {review?.assigned && review.blockers.length === 0 && <p className="text-sm text-slate-600">No kickoff blockers have been flagged.</p>}
    <div className="grid gap-3">
      {review?.blockers.map(blocker => {
        const draft = drafts[blocker.id] || { decision: '', resolution: '' };
        const update = (patch: Partial<typeof draft>) => setDrafts(previous => ({ ...previous, [blocker.id]: { ...draft, ...patch } }));
        return <article key={blocker.id} className="min-w-0 rounded-xl border border-slate-200 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-slate-900">{blocker.question}</h3>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${blocker.resolved_at ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-950'}`}>{blocker.resolved_at ? 'Resolved' : 'Awaiting client'}</span></div>
          <blockquote className="mt-2 break-words border-l-2 border-slate-300 pl-3 text-slate-600">{blocker.requirement.evidence}</blockquote>
          {blocker.requirement.explanation && <p className="mt-2 text-slate-700"><strong className="font-medium text-slate-900">Blocker note:</strong> {blocker.requirement.explanation}</p>}
          {blocker.created_at && <p className="mt-1.5 text-xs text-slate-500">Flagged {formatDateTime(blocker.created_at)}{blocker.brief_revision ? ` · Brief rev ${blocker.brief_revision}` : ''}{blocker.resolved_at ? ` · Resolved ${formatDateTime(blocker.resolved_at)}` : ''}</p>}
          {blocker.resolved_at ? <p className="mt-3 text-slate-800"><strong>{blocker.decision === 'yes' ? 'Yes.' : 'No.'}</strong> {blocker.resolution}</p> :
            role === 'client' && review.finalized && <form onSubmit={event => resolve(event, blocker.id)} className="mt-4 grid gap-3">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Kickoff decision">
                {(['yes', 'no'] as const).map(decision => <button key={decision} type="button" onClick={() => update({ decision })} aria-pressed={draft.decision === decision}
                  className={`min-h-10 rounded-lg border px-4 font-semibold ${draft.decision === decision ? 'border-blue-700 bg-blue-50 text-blue-900' : 'border-slate-300 text-slate-700'}`}>{decision === 'yes' ? 'Yes' : 'No'}</button>)}
              </div>
              <label className="grid gap-1 font-semibold">Resolution for the brief
                <textarea required minLength={3} maxLength={500} rows={2} value={draft.resolution} onChange={event => update({ resolution: event.target.value })}
                  className="rounded-lg border border-slate-300 p-2.5 font-normal" />
              </label>
              <button type="submit" disabled={busy || loading || !draft.decision} className="min-h-10 w-fit rounded-lg bg-blue-700 px-4 font-semibold text-white disabled:opacity-50">Resolve and update brief</button>
            </form>}
        </article>;
      })}
    </div>
  </section>;
}
