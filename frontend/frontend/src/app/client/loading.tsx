import React from 'react';

export default function ClientLoading() {
  return (
    <div className="h-full min-h-0 flex flex-col gap-3 animate-pulse">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 flex-1 min-h-0">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="dev-box p-5 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#dbe8f6]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded bg-[#dbe8f6]" />
                <div className="h-3 w-1/2 rounded bg-[#e8f1fb]" />
              </div>
            </div>
            <div className="h-3 w-full rounded bg-[#e8f1fb]" />
            <div className="h-3 w-4/5 rounded bg-[#e8f1fb]" />
            <div className="flex gap-2 mt-auto pt-2">
              <div className="h-6 w-16 rounded-full bg-[#e1eefe]" />
              <div className="h-6 w-16 rounded-full bg-[#e1eefe]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
