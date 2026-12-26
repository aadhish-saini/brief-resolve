'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { DevEditableProfile } from '@/types/developer-workspace';

export function ProfileCompletionBanner({ profile }: { profile: DevEditableProfile }) {
  const checks = [
    { label: 'Title', done: Boolean(profile.title.trim()) },
    { label: 'Bio', done: Boolean(profile.bio.trim()) },
    { label: 'Location', done: Boolean(profile.location.trim()) },
    {
      label: 'Technical Skills',
      done:
        profile.technicalSkills.languages.length +
          profile.technicalSkills.frameworks.length +
          profile.technicalSkills.databases.length +
          profile.technicalSkills.tools.length >
        0,
    },
    { label: 'Portfolio Project', done: profile.portfolio.length > 0 },
    {
      label: 'Social Links',
      done: Boolean(profile.githubUrl || profile.linkedinUrl || profile.portfolioUrl),
    },
  ];

  const completed = checks.filter((c) => c.done).length;
  const pct = Math.round((completed / checks.length) * 100);
  if (pct >= 100) return null;

  const missing = checks.filter((c) => !c.done).map((c) => c.label);

  return (
    <div className="dev-box p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[#bcd6fb] bg-[#f0f7ff]">
      <div className="min-w-0 flex items-start gap-3">
        <span className="w-9 h-9 rounded-[10px] bg-[#2f6bff] text-white grid place-items-center shrink-0 mt-0.5">
          <Sparkles className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[#101828]">
            Complete your developer profile ({pct}%)
          </p>
          <p className="text-[12.5px] text-[#344054] mt-0.5">
            Missing: {missing.join(', ')}. Complete profiles help real clients discover and invite
            you to projects.
          </p>
          <div className="mt-2 h-1.5 w-full max-w-[260px] rounded-full bg-[#dbe8f6] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2f6bff] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <Link
        href="/developer/profile"
        className="dev-btn dev-blue h-[36px] px-4 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
      >
        Complete Profile
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
