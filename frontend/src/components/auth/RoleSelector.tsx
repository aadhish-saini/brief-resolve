'use client';

import React from 'react';
import { Briefcase, Code2 } from 'lucide-react';
import type { UserRole } from '@/lib/supabase/roles';

interface RoleSelectorProps {
  value: UserRole;
  onChange: (role: UserRole) => void;
  disabled?: boolean;
  compact?: boolean;
}

const ROLE_OPTIONS: Array<{
  id: UserRole;
  label: string;
  icon: typeof Briefcase;
}> = [
  { id: 'client', label: 'Client', icon: Briefcase },
  { id: 'developer', label: 'Developer', icon: Code2 },
];

/**
 * Compact segmented account-type selector for Login / Signup.
 */
export function RoleSelector({
  value,
  onChange,
  disabled = false,
  compact = false,
}: RoleSelectorProps) {
  return (
    <div className="flex items-center justify-center">
      <div
        role="radiogroup"
        aria-label="Account role"
        className={`inline-grid grid-cols-2 w-full rounded-[10px] bg-[#F1F5F9] border border-[#E2E8F0] p-[3px] select-none ${
          compact ? 'h-[38px]' : 'h-[40px]'
        }`}
      >
        {ROLE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = value === opt.id;

          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(opt.id)}
              className={`h-full rounded-[7px] px-3 inline-flex items-center justify-center gap-1.5 text-[13px] font-medium transition-all duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                selected
                  ? 'bg-white text-[#2563EB] shadow-[0_1px_4px_rgba(23,43,77,0.08)] border border-[#DBEAFE]'
                  : 'border border-transparent text-[#64748B] hover:text-[#172B4D]'
              }`}
            >
              <Icon className="w-[14px] h-[14px] shrink-0" strokeWidth={2} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
