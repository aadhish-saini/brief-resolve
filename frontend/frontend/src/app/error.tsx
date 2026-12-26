'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen w-full grid place-items-center bg-[#F6F9FC] p-6">
      <div className="w-full max-w-md rounded-[20px] bg-white border border-[#E2E8F0] shadow-sm p-6 text-center">
        <span className="w-11 h-11 rounded-full bg-[#FEF2F2] text-[#DC2626] grid place-items-center mx-auto mb-3">
          <AlertTriangle className="w-5 h-5" />
        </span>
        <h1 className="text-[19px] font-bold text-[#172B4D]">Something went wrong</h1>
        <p className="mt-1.5 text-[13.5px] text-[#64748B]">
          An unexpected error occurred while rendering this page. Please try again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-4 h-10 px-5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Try Again
        </button>
      </div>
    </div>
  );
}
