'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function DeveloperError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="h-full dev-box grid place-items-center p-8 text-center">
      <div className="max-w-md">
        <span className="w-11 h-11 rounded-full bg-[#fdf0f2] text-[#d92d20] grid place-items-center mx-auto mb-3">
          <AlertTriangle className="w-5 h-5" />
        </span>
        <h2 className="text-[18px] font-bold text-[#101828]">Unable to load this section</h2>
        <p className="mt-1 text-[13.5px] text-[#475467]">
          Something went wrong while loading this Developer Dashboard view. Your other sections are
          unaffected.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-4 dev-btn dev-blue h-9 px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          Retry
        </button>
      </div>
    </div>
  );
}
