'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, GitPullRequest, Plus } from 'lucide-react';
import type { ChangeRequestItem, ChangeRequestStatus, ClientProject, PriorityLevel } from '@/types/workspace';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';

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
}

const STATUS_MAP: Record<string, ChangeRequestStatus> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  completed: 'Completed',
};

const PRIORITY_MAP: Record<string, PriorityLevel> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

function mapRow(row: ApiChangeRequestRow): ChangeRequestItem & { submittedBy: string | null } {
  const created = row.created_at
    ? new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Today';
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    relatedRequirement: row.related_requirement || 'General Scope',
    reason: row.reason || '',
    priority: PRIORITY_MAP[(row.priority || 'medium').toLowerCase()] || 'Medium',
    submittedDate: created,
    status: STATUS_MAP[(row.status || 'submitted').toLowerCase()] || 'Submitted',
    developerResponse: row.developer_response || undefined,
    submittedBy: row.submitted_by,
  };
}

export function ChangeRequestsTab({ project }: { project: ClientProject }) {
  const live = isSupabaseConfigured();
  const { submitChangeRequest, updateChangeRequestStatus } = useClientWorkspace();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [relatedRequirement, setRelatedRequirement] = useState('');
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [liveItems, setLiveItems] = useState<Array<ChangeRequestItem & { submittedBy: string | null }>>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(project.aiWorkflow?.ownerId ?? null);

  const loadLiveChangeRequests = useCallback(async (signal?: AbortSignal) => {
    if (!live) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/change-requests?projectId=${encodeURIComponent(project.id)}`, {
        cache: 'no-store',
        signal,
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not load change requests.');
      }
      if (!signal?.aborted) {
        const rows = Array.isArray(payload.changeRequests) ? (payload.changeRequests as ApiChangeRequestRow[]) : [];
        setLiveItems(rows.map(mapRow));
      }
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : 'Could not load change requests.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [live, project.id]);

  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    void loadLiveChangeRequests(controller.signal);
    const supabase = createSupabaseBrowserClient();
    getBrowserWorkspaceUser(supabase).then(({ data }) => {
      if (!controller.signal.aborted && data.user?.id) {
        setCurrentUserId(data.user.id);
      }
    });
    return () => controller.abort();
  }, [live, loadLiveChangeRequests]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);

    if (!live) {
      try {
        submitChangeRequest(project.id, {
          title,
          relatedRequirement: relatedRequirement || 'General Scope',
          reason: reason || 'Updated project priority',
          description,
          priority,
        });
        setTitle('');
        setRelatedRequirement('');
        setReason('');
        setDescription('');
        setShowForm(false);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    try {
      const response = await fetch('/api/change-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id,
          title: title.trim(),
          relatedRequirement: relatedRequirement.trim() || 'General Scope',
          reason: reason.trim() || 'Updated project priority',
          description: description.trim(),
          priority: priority.toLowerCase(),
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok || !payload.changeRequest) {
        throw new Error(payload.error || 'Could not submit change request.');
      }
      setLiveItems((prev) => [mapRow(payload.changeRequest as ApiChangeRequestRow), ...prev]);
      setTitle('');
      setRelatedRequirement('');
      setReason('');
      setDescription('');
      setPriority('Medium');
      setShowForm(false);
      setNotice('Change request saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit change request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusUpdate(crId: string, nextStatus: 'Approved' | 'Rejected') {
    if (!live) {
      updateChangeRequestStatus(project.id, crId, nextStatus);
      return;
    }
    if (updatingId) return;
    setUpdatingId(crId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/change-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: crId, status: nextStatus.toLowerCase() }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok || !payload.changeRequest) {
        throw new Error(payload.error || 'Could not update change request.');
      }
      const updated = mapRow(payload.changeRequest as ApiChangeRequestRow);
      setLiveItems((prev) => prev.map((item) => (item.id === crId ? updated : item)));
      setNotice(`Change request marked ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update change request.');
    } finally {
      setUpdatingId(null);
    }
  }

  const items: Array<ChangeRequestItem & { submittedBy?: string | null }> = live
    ? liveItems
    : project.changeRequests;

  return (
    <div className="flex flex-col gap-[20px]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold text-[#171d22]">Change Requests</h2>
          <p className="text-[13.5px] text-[#4b5a66]">
            Approved change requests create a new immutable Project Packet version instead of
            overwriting previous versions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="self-start sm:self-auto h-9 px-4 br-dash-primary-btn text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Change Request
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#f5332f]/50 bg-[#f5332f]/10 px-4 py-3 text-[13px] text-[#b91c1c] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-[12px] border border-[#2fbf55]/50 bg-[#e6f9ed] px-4 py-3 text-[13px] text-[#15803d] flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="br-dash-panel border border-[#0a73ff]/35 p-5 flex flex-col gap-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              id="cr-title"
              name="title"
              type="text"
              required
              aria-label="Request title"
              placeholder="Request title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 br-dash-input px-3.5 text-[13.5px]"
            />
            <select
              id="cr-priority"
              name="priority"
              aria-label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className="h-10 br-dash-input px-3 text-[13.5px]"
            >
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              id="cr-related"
              name="relatedRequirement"
              type="text"
              aria-label="Related requirement"
              placeholder="Related requirement (e.g., Catalog filter)"
              value={relatedRequirement}
              onChange={(e) => setRelatedRequirement(e.target.value)}
              className="h-10 br-dash-input px-3.5 text-[13.5px]"
            />
            <input
              id="cr-reason"
              name="reason"
              type="text"
              aria-label="Reason for change"
              placeholder="Reason for change"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-10 br-dash-input px-3.5 text-[13.5px]"
            />
          </div>
          <textarea
            id="cr-description"
            name="description"
            rows={3}
            required
            aria-label="Change description"
            placeholder="Describe the requested change clearly..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="br-dash-input px-3.5 py-2.5 text-[13.5px]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="h-9 px-4 br-dash-outline-btn text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 min-w-[136px] px-4 br-dash-primary-btn text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-65"
            >
              {submitting && <ButtonSpinner className="w-3.5 h-3.5" />}
              <span>{submitting ? 'Submitting...' : 'Submit Request'}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="br-dash-panel p-8 text-center text-[13.5px] text-[#4b5a66]">
          Loading change requests…
        </div>
      ) : items.length === 0 ? (
        <div className="br-dash-panel border border-dashed border-[#a9cbe0] p-10 text-center">
          <GitPullRequest className="w-7 h-7 text-[#7b8a96] mx-auto mb-2" />
          <p className="text-[14.5px] font-semibold text-[#171d22]">No change requests yet</p>
          <p className="text-[13.5px] text-[#4b5a66] mt-1">
            Submit a request whenever scope needs an update after requirements are established.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((cr) => {
            const isOwnRequest = Boolean(live && currentUserId && cr.submittedBy === currentUserId);
            const canDecide =
              cr.status !== 'Approved' &&
              cr.status !== 'Rejected' &&
              cr.status !== 'Completed' &&
              !isOwnRequest;
            return (
              <article key={cr.id} className="br-dash-panel p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15.5px] font-semibold text-[#171d22]">{cr.title}</h3>
                    <StatusBadge label={cr.status} />
                    <StatusBadge label={cr.priority} />
                  </div>
                  <span className="text-[12px] text-[#7b8a96]">Submitted {cr.submittedDate}</span>
                </div>
                <p className="text-[13.5px] text-[#4b5a66]">{cr.description}</p>
                <p className="text-[12.5px] text-[#4b5a66]">
                  <strong className="text-[#171d22]">Related:</strong> {cr.relatedRequirement}
                  {cr.reason ? (
                    <>
                      {' '}
                      · <strong className="text-[#171d22]">Reason:</strong> {cr.reason}
                    </>
                  ) : null}
                </p>

                {cr.developerResponse && (
                  <div className="rounded-[10px] bg-[#e6f3fc] border border-[#c3dceb] px-3.5 py-2.5 text-[12.5px] text-[#4b5a66]">
                    <strong className="text-[#171d22]">Developer note:</strong> {cr.developerResponse}
                  </div>
                )}

                {cr.resultingVersion && (
                  <p className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#15803d]">
                    <CheckCircle2 className="w-4 h-4 text-[#2fbf55]" />
                    Created Packet v{cr.resultingVersion}
                  </p>
                )}

                {canDecide && (
                  <div className="pt-2 border-t border-[#c3dceb] flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={updatingId === cr.id}
                      onClick={() => handleStatusUpdate(cr.id, 'Approved')}
                      className="h-8 px-3 rounded-[8px] bg-[#2fbf55] hover:bg-[#24a647] text-white text-[12px] font-medium cursor-pointer disabled:opacity-60"
                    >
                      Approve &amp; Create New Packet Version
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === cr.id}
                      onClick={() => handleStatusUpdate(cr.id, 'Rejected')}
                      className="h-8 px-3 rounded-[8px] border border-[#f5332f]/50 bg-[#f5332f]/10 text-[#f5332f] text-[12px] font-medium cursor-pointer disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}

                {isOwnRequest && cr.status !== 'Approved' && cr.status !== 'Rejected' && cr.status !== 'Completed' && (
                  <p className="pt-2 border-t border-[#c3dceb] text-[12px] text-[#7b8a96]">
                    Awaiting review from the other project participant.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
