import React from 'react';

type Tone = 'blue' | 'teal' | 'green' | 'amber' | 'red' | 'slate';

const TONE_MAP: Record<Tone, string> = {
  blue: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  teal: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
  green: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  amber: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  red: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  slate: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
};

const DOT_MAP: Record<Tone, string> = {
  blue: 'bg-[#2563EB]',
  teal: 'bg-[#14B8A6]',
  green: 'bg-[#22C55E]',
  amber: 'bg-[#F59E0B]',
  red: 'bg-[#EF4444]',
  slate: 'bg-[#64748B]',
};

export function getStatusTone(status: string): Tone {
  switch (status) {
    case 'Completed':
    case 'Active':
    case 'Verified':
    case 'Approved':
    case 'Answered':
    case 'Available':
      return 'green';
    case 'Ready for Development':
    case 'Shared with Developer':
    case 'Submitted':
      return 'teal';
    case 'In Progress':
    case 'Open for Selection':
    case 'Pending Client Approval':
      return 'blue';
    case 'In Clarification':
    case 'Needs Clarification':
    case 'Pending Approval':
    case 'Request Sent':
    case 'Awaiting Response':
    case 'Under Review':
    case 'Pending':
    case 'Limited':
    case 'Medium':
      return 'amber';
    case 'Rejected':
    case 'Cancelled':
    case 'On Hold':
    case 'High':
      return 'red';
    default:
      return 'slate';
  }
}

export function StatusBadge({
  label,
  tone,
  dot = true,
}: {
  label: string;
  tone?: Tone;
  dot?: boolean;
}) {
  const resolved = tone ?? getStatusTone(label);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${TONE_MAP[resolved]}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_MAP[resolved]}`} />}
      {label}
    </span>
  );
}
