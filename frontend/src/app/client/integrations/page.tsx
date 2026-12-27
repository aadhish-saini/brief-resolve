'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Code2, Copy, KeyRound } from 'lucide-react';

type ApiKey = { id: string; label: string; suffix: string; created_at: string; revoked_at: string | null };
const endpoint = '/api/integrations/keys';

export default function IntegrationsPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [label, setLabel] = useState('');
  const [token, setToken] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load API keys.');
      setKeys(data.keys);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function mutate(method: 'POST' | 'DELETE', body: object) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'API key changes could not be saved.');
      return data;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'API key changes could not be saved.');
      return null;
    } finally { setBusy(false); }
  }

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = await mutate('POST', { label });
    if (!data) return;
    setKeys(previous => [data.key, ...previous]);
    setToken(data.token);
    setLabel('');
  }

  async function revoke(id: string) {
    if (busy) return;
    if (!await mutate('DELETE', { id })) return;
    setKeys(previous => previous.map(key => key.id === id ? { ...key, revoked_at: new Date().toISOString() } : key));
    setConfirm(null);
    setToken('');
    setNotice('API key revoked.');
  }

  return <div className="mx-auto grid w-full max-w-4xl gap-5 overflow-y-auto p-1 pb-6">
    <header className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <Code2 className="mb-3 text-blue-700" size={26} aria-hidden />
      <h1 className="text-3xl font-semibold text-slate-900">BriefResolve API</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-700">Connect an intake form or CRM to your workspace. Send a request, answer its scope questions, and receive a structured brief with source evidence.</p>
      <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold text-blue-700">
        <a className="underline underline-offset-4" href="/briefresolve.openapi.json" download>Download OpenAPI spec</a>
        <a className="underline underline-offset-4" href="/briefresolve.postman_collection.json" download>Download Postman collection</a>
      </div>
    </header>
    <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex items-center gap-2"><KeyRound size={19} className="text-blue-700" aria-hidden /><h2 className="text-lg font-semibold">Workspace API keys</h2></div>
      <form className="flex flex-wrap items-end gap-3" onSubmit={issue}>
        <label className="grid min-w-52 flex-1 gap-1 text-sm font-semibold">Key label
          <input value={label} onChange={event => setLabel(event.target.value)} minLength={2} maxLength={50} required placeholder="Postman or your integration"
            className="min-h-10 rounded-lg border border-slate-300 px-3 font-normal" />
        </label>
        <button type="submit" disabled={busy || loading} className="min-h-10 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50">Create API key</button>
      </form>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      {token && <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
        <label className="grid gap-2 font-semibold">Copy your new key. This is the only time it appears in full.
          <input aria-label="New API key" value={token} readOnly onFocus={event => event.target.select()} className="w-full rounded-lg border border-blue-200 bg-white p-2 font-mono text-xs" />
        </label>
        <div className="mt-2 flex gap-4">
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(token); setNotice('API key copied.'); } catch { setNotice('Select the key and copy it manually.'); } }} className="flex items-center gap-1 font-semibold"><Copy size={15} aria-hidden /> Copy key</button>
          <button type="button" onClick={() => setToken('')} className="font-semibold underline">Done</button>
        </div>
      </div>}
      {loading && <p role="status" className="text-sm text-slate-600">Loading keys…</p>}
      {!loading && keys.length === 0 && !error && <p className="text-sm text-slate-600">Create a key when you are ready to connect your first integration.</p>}
      <ul className="divide-y divide-slate-200">
        {keys.map(key => <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm" key={key.id}>
          <span><strong>{key.label}</strong> <span className="ml-2 font-mono text-xs text-slate-600">…{key.suffix}</span></span>
          {key.revoked_at ? <span className="text-slate-600">Revoked</span> : confirm === key.id ?
            <span className="flex gap-3"><button onClick={() => revoke(key.id)} disabled={busy} type="button" className="font-semibold text-red-800">Confirm revoke</button>
              <button onClick={() => setConfirm(null)} type="button" className="underline">Cancel</button></span> :
            <button onClick={() => setConfirm(key.id)} type="button" className="font-semibold text-red-800">Revoke key</button>}
        </li>)}
      </ul>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-sm text-slate-700">
      <h2 className="text-lg font-semibold text-slate-900">Try it in Postman</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-6">
        <li>Import the collection and enter your app URL and API key in its variables.</li>
        <li>Run Create bakery brief. The response includes confirmed requirements, source quotes, and open questions.</li>
        <li>Run Answer and finalize, then Replay creation to verify the same brief is returned. Change <code>onlinePayment</code> from <code>yes</code> to <code>no</code> and run the collection again to compare the checkout scope.</li>
      </ol>
    </section>
  </div>;
}
