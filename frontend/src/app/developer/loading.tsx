import React from 'react';

export default function DeveloperLoading() {
  return (
    <div className="h-full min-h-0 flex flex-col gap-4 animate-pulse">
      <div className="h-8 w-64 rounded bg-[#dbe8f6]" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="dev-box h-[86px] p-4 flex flex-col justify-between">
            <div className="h-3 w-24 rounded bg-[#e8f1fb]" />
            <div className="h-6 w-12 rounded bg-[#dbe8f6]" />
          </div>
        ))}
      </div>
      <div className="dev-box flex-1 min-h-[220px] p-5 space-y-3">
        <div className="h-4 w-40 rounded bg-[#dbe8f6]" />
        <div className="h-3 w-full rounded bg-[#e8f1fb]" />
        <div className="h-3 w-5/6 rounded bg-[#e8f1fb]" />
        <div className="h-3 w-2/3 rounded bg-[#e8f1fb]" />
      </div>
    </div>
  );
}
