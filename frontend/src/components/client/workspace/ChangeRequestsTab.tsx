'use client';

import React, { useState } from 'react';
import { CheckCircle2, GitPullRequest, Plus } from 'lucide-react';
import type { ClientProject, PriorityLevel } from '@/types/workspace';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';

export function ChangeRequestsTab({ project }: { project: ClientProject }) {
  const { submitChangeRequest, updateChangeRequestStatus } = useClientWorkspace();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [relatedRequirement, setRelatedRequirement] = useState('');
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [submitting, setSubmitting] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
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
  }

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

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="br-dash-panel border border-[#0a73ff]/35 p-5 flex flex-col gap-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Request title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 br-dash-input px-3.5 text-[13.5px]"
            />
            <select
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
              type="text"
              placeholder="Related requirement (e.g., Catalog filter)"
              value={relatedRequirement}
              onChange={(e) => setRelatedRequirement(e.target.value)}
              className="h-10 br-dash-input px-3.5 text-[13.5px]"
            />
            <input
              type="text"
              placeholder="Reason for change"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-10 br-dash-input px-3.5 text-[13.5px]"
            />
          </div>
          <textarea
            rows={3}
            required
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

      {project.changeRequests.length === 0 ? (
        <div className="br-dash-panel border border-dashed border-[#a9cbe0] p-10 text-center">
          <GitPullRequest className="w-7 h-7 text-[#7b8a96] mx-auto mb-2" />
          <p className="text-[14.5px] font-semibold text-[#171d22]">No change requests yet</p>
          <p className="text-[13.5px] text-[#4b5a66] mt-1">
            Submit a request whenever scope needs an update after requirements are established.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {project.changeRequests.map((cr) => (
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
                <strong className="text-[#171d22]">Related:</strong> {cr.relatedRequirement} ·{' '}
                <strong className="text-[#171d22]">Reason:</strong> {cr.reason}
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

              {cr.status !== 'Approved' && cr.status !== 'Rejected' && (
                <div className="pt-2 border-t border-[#c3dceb] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateChangeRequestStatus(project.id, cr.id, 'Approved')}
                    className="h-8 px-3 rounded-[8px] bg-[#2fbf55] hover:bg-[#24a647] text-white text-[12px] font-medium cursor-pointer"
                  >
                    Approve &amp; Create New Packet Version
                  </button>
                  <button
                    type="button"
                    onClick={() => updateChangeRequestStatus(project.id, cr.id, 'Rejected')}
                    className="h-8 px-3 rounded-[8px] border border-[#f5332f]/50 bg-[#f5332f]/10 text-[#f5332f] text-[12px] font-medium cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
