'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, ExternalLink, GitPullRequest, Search } from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser } from '@/lib/supabase/client';
import { ButtonSpinner, ListSkeleton } from '@/components/ui/LoadingPrimitives';

interface ApiChangeRequestRow {
  id: string;
  project_id: string;
  title: string;
  description: string;
  related_requirement: string | null;
  reason: string | null;
  priority: string | null;
  status: string | null;
  developer_response: string | null;
  submitted_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  completed: 'Completed',
};

const ALLOWED_FILTERS = ['all', 'submitted', 'under_review', 'approved', 'rejected', 'completed'] as const;

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function DeveloperChangeRequestsPage() {
  const { projects, refreshWorkspace } = useDeveloperWorkspace();
  const [rows, setRows] = useState<ApiChangeRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<(typeof ALLOWED_FILTERS)[number]>('all');
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const projectNames = useMemo(
    () => new Map(projects.map((p) => [p.id, p.title])),
    [projects]
  );

  const loadRequests = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/change-requests', { cache: 'no-store', signal });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        changeRequests?: ApiChangeRequestRow[];
      };
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not load change requests.');
      }
      if (!signal?.aborted) {
        setRows(Array.isArray(payload.changeRequests) ? payload.changeRequests : []);
      }
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : 'Could not load change requests.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadRequests(controller.signal);
    const supabase = createSupabaseBrowserClient();
    getBrowserWorkspaceUser(supabase).then(({ data }) => {
      if (!controller.signal.aborted && data.user?.id) {
        setCurrentUserId(data.user.id);
      }
    });
    return () => controller.abort();
  }, [loadRequests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const st = (r.status || 'submitted').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      const proj = projectNames.get(r.project_id) || '';
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        proj.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, search, projectNames]);

  async function updateStatus(id: string, nextStatus: 'under_review' | 'approved' | 'rejected') {
    if (updatingId) return;
    setUpdatingId(id);
    setError(null);
    setNotice(null);
    try {
      const response = (notes[id] || '').trim();
      const res = await fetch('/api/change-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status: nextStatus,
          ...(response ? { response } : {}),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        changeRequest?: ApiChangeRequestRow;
      };
      if (!res.ok || !payload.ok || !payload.changeRequest) {
        throw new Error(payload.error || 'Could not update change request.');
      }
      setRows((prev) => prev.map((r) => (r.id === id ? payload.changeRequest! : r)));
      setNotice(`Change request marked ${STATUS_LABELS[nextStatus] || nextStatus}.`);
      void refreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update change request.');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-4 overflow-hidden">
      <div className="shrink-0">
        <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
          Change Requests
        </h1>
        <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
          Review and respond to scope change requests across your assigned projects.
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

      {notice && (
        <div
          role="status"
          className="shrink-0 rounded-[12px] border border-[#22C55E]/40 bg-[#e6f9ed] px-4 py-3 text-[13px] text-[#15803d] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Filters */}
      <div className="shrink-0 dev-box p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {ALLOWED_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-8 px-3 rounded-[8px] text-[12.5px] border transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#2f6bff] border-[#2f6bff] text-white font-medium'
                  : 'bg-[#f8fbff] border-[#d3e2f3] text-[#344054] hover:border-[#2f6bff]'
              }`}
            >
              {st === 'all' ? 'All' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-[280px]">
          <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="dev-cr-search"
            name="search"
            type="search"
            aria-label="Search change requests"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project or title..."
            className="w-full dev-input !h-[36px] !pl-9"
          />
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 min-h-0 overflow-y-auto dev-scroll pr-1 pb-4">
        {loading ? (
          <div className="dev-box p-5">
            <ListSkeleton rows={4} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="dev-box border border-dashed border-[#c3dceb] p-12 text-center">
            <GitPullRequest className="w-8 h-8 text-[#667085] mx-auto mb-2" />
            <h2 className="text-[15.5px] font-semibold text-[#101828]">
              {rows.length === 0 ? 'No change requests yet' : 'No matching change requests'}
            </h2>
            <p className="mt-1 text-[13.5px] text-[#475467]">
              {rows.length === 0
                ? 'Scope change requests submitted on your assigned projects will appear here.'
                : 'Try adjusting your status filter or search query.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((cr) => {
              const statusKey = (cr.status || 'submitted').toLowerCase();
              const isOwn = Boolean(currentUserId && cr.submitted_by === currentUserId);
              const canReview =
                !isOwn && (statusKey === 'submitted' || statusKey === 'under_review');
              const isBusy = updatingId === cr.id;
              const projName = projectNames.get(cr.project_id) || 'Assigned Project';
              return (
                <article key={cr.id} className="dev-box p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15.5px] font-bold text-[#101828]">{cr.title}</h2>
                        <span className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[11px] font-semibold">
                          {STATUS_LABELS[statusKey] || cr.status}
                        </span>
                        <span className="rounded-full bg-[#f2f4f7] text-[#344054] px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                          {cr.priority || 'medium'} priority
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-[#667085]">
                        Project: <strong className="text-[#344054]">{projName}</strong> · Created{' '}
                        {formatDate(cr.created_at)} · Updated {formatDate(cr.updated_at)}
                      </p>
                    </div>
                    <Link
                      href={`/developer/projects/${cr.project_id}?tab=changes`}
                      className="dev-btn dev-soft h-8 px-3 text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open Project
                    </Link>
                  </div>

                  <p className="text-[13.5px] text-[#344054] leading-relaxed">{cr.description}</p>
                  <p className="text-[12.5px] text-[#475467]">
                    <strong>Related:</strong> {cr.related_requirement || 'General Scope'}
                    {cr.reason ? ` · Reason: ${cr.reason}` : ''}
                  </p>

                  {cr.developer_response && (
                    <div className="rounded-[10px] bg-[#e6f9ed] border border-[#22C55E]/30 px-3.5 py-2 text-[12.5px] text-[#14532d]">
                      <strong>Response note:</strong> {cr.developer_response}
                    </div>
                  )}

                  {canReview && (
                    <div className="pt-2 border-t border-[#dbe8f6] flex flex-col sm:flex-row gap-2">
                      <label htmlFor={`cr-note-${cr.id}`} className="sr-only">
                        Response note for {cr.title}
                      </label>
                      <input
                        id={`cr-note-${cr.id}`}
                        name="response"
                        type="text"
                        value={notes[cr.id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [cr.id]: e.target.value }))}
                        placeholder="Add technical impact or estimate note..."
                        className="flex-1 dev-input !h-[36px]"
                      />
                      {statusKey === 'submitted' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void updateStatus(cr.id, 'under_review')}
                          className="dev-btn dev-soft h-[36px] px-3 text-[12px] font-medium inline-flex items-center justify-center gap-1 disabled:opacity-60"
                        >
                          {isBusy && <ButtonSpinner className="w-3.5 h-3.5" />}
                          Mark Under Review
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void updateStatus(cr.id, 'approved')}
                        className="dev-btn dev-blue h-[36px] px-3.5 text-[12px] font-medium inline-flex items-center justify-center gap-1 disabled:opacity-60"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void updateStatus(cr.id, 'rejected')}
                        className="dev-btn h-[36px] px-3.5 text-[12px] font-medium disabled:opacity-60"
                        style={{ color: '#d92d20', background: '#fdf0f2', borderColor: '#f7caca' }}
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {isOwn && statusKey !== 'approved' && statusKey !== 'rejected' && statusKey !== 'completed' && (
                    <p className="pt-2 border-t border-[#dbe8f6] text-[12px] text-[#667085]">
                      Awaiting review from the client.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
