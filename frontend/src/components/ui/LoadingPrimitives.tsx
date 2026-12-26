'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export function ButtonSpinner({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <Loader2
      className={`shrink-0 animate-spin motion-reduce:animate-none ${className}`}
      aria-hidden="true"
    />
  );
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded bg-[#dbe8f6] animate-pulse motion-reduce:animate-none ${className}`}
    />
  );
}

export function InlineLoader({
  label = 'Loading...',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 text-[13.5px] text-[#475467] ${className}`}
    >
      <ButtonSpinner className="w-4 h-4 text-[#2563EB]" />
      <span>{label}</span>
    </div>
  );
}

export function CardGridSkeleton({
  count = 6,
  className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className} role="status" aria-label="Loading items">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="dev-box p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-h-[175px]"
        >
          <div className="flex items-start gap-3">
            <SkeletonBlock className="w-12 h-12 rounded-full shrink-0" />
            <div className="flex-1 space-y-2 pt-1">
              <SkeletonBlock className="h-4 w-2/3" />
              <SkeletonBlock className="h-3 w-1/2 bg-[#e8f1fb]" />
            </div>
          </div>
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-full bg-[#e8f1fb]" />
            <SkeletonBlock className="h-3 w-4/5 bg-[#e8f1fb]" />
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex gap-1.5">
              <SkeletonBlock className="h-6 w-16 rounded-full bg-[#e1eefe]" />
              <SkeletonBlock className="h-6 w-16 rounded-full bg-[#e1eefe]" />
            </div>
            <SkeletonBlock className="h-8 w-20 rounded-[8px] bg-[#e1eefe]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#dbe8f6] p-4" role="status" aria-label="Loading list">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <SkeletonBlock className="w-8 h-8 rounded-[8px] shrink-0 bg-[#e1eefe]" />
            <div className="space-y-1.5 flex-1 max-w-[320px]">
              <SkeletonBlock className="h-3.5 w-3/4" />
              <SkeletonBlock className="h-2.5 w-1/2 bg-[#e8f1fb]" />
            </div>
          </div>
          <SkeletonBlock className="h-7 w-20 rounded-[8px] bg-[#e1eefe] shrink-0" />
        </div>
      ))}
    </div>
  );
}
