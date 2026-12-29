import React from 'react';
import { Clock } from 'lucide-react';
import { formatActivityType } from '@/lib/ai-project-mapper';
import type { ClientProject } from '@/types/workspace';

export function ProjectActivityTab({ project }: { project: ClientProject }) {
  return (
    <div className="br-dash-panel p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold text-[#171d22] mb-4">Project Activity Timeline</h2>

      {project.activities.length === 0 ? (
        <p className="text-[13.5px] text-[#7b8a96]">No activity logged yet.</p>
      ) : (
        <ol className="relative border-l border-[#a9cbe0] ml-2.5 space-y-5">
          {project.activities.map((entry) => (
            <li key={entry.id} className="pl-6 relative">
              <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#0a73ff] ring-4 ring-[#d9eefb]" />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <p className="text-[14px] font-semibold text-[#171d22]">
                  {formatActivityType(entry.type)}
                </p>
                <span className="inline-flex items-center gap-1 text-[12px] text-[#7b8a96]">
                  <Clock className="w-3.5 h-3.5" />
                  {entry.timestamp}
                </span>
              </div>
              <p className="mt-1 text-[13.5px] text-[#4b5a66]">{entry.description}</p>
              <p className="mt-0.5 text-[12px] text-[#7b8a96]">By {entry.actor}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
