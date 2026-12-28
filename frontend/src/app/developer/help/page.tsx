'use client';

import React, { useState } from 'react';
import { SupportLinks } from '@/components/layout/SupportLinks';
import {
  BookOpen,
  ChevronDown,
  FileText,
  Inbox,
  MessageSquare,
} from 'lucide-react';

const FAQS = [
  {
    q: 'How do project requests work?',
    a: 'When a client invites you to a project, it appears under Project Requests. Viewing the request details never assigns it automatically — you must click Accept Request to add it to My Projects.',
  },
  {
    q: 'Where do I review project briefs and client requirements?',
    a: 'Open any project from My Projects and select the Project Brief / Requirements tab inside the workspace. It contains objectives, functional/non-functional requirements, scope, and pending decisions.',
  },
  {
    q: 'How should I handle client change requests?',
    a: 'Inside the Project Workspace, open the Change Requests tab. You can review the reason for each change, set its status (Under Review, Approved, or Rejected), and post your developer response.',
  },
  {
    q: 'Why do some files say "Storage URL pending"?',
    a: 'A file needs a storage location before it can be downloaded. Ask the project owner to upload it again if the link is missing.',
  },
];

export default function DeveloperHelpPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-4 overflow-hidden">
      <div className="shrink-0 w-full max-w-[1120px] mx-auto px-0.5">
        <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
          Help &amp; Support
        </h1>
        <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
          Guides, frequently asked questions, and support for your developer workspace.
        </p>
      </div>

      <div className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden dev-scroll pr-0.5 sm:pr-1">
        <div className="w-full max-w-[1120px] mx-auto space-y-4 pb-5">
          {/* Quick Guides */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[
              {
                icon: Inbox,
                title: 'Reviewing Invitations',
                text: 'Inspect required skills, budget, and timeline before clicking Accept Request.',
              },
              {
                icon: FileText,
                title: 'Deliverables & Files',
                text: 'Track client assets in My Files and submit milestone updates inside each workspace.',
              },
              {
                icon: MessageSquare,
                title: 'Client Communication',
                text: 'Keep project discussions organized in Messages using project-specific threads.',
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="dev-box p-4 sm:p-5 flex flex-col gap-2">
                <span className="w-9 h-9 rounded-[10px] bg-[#e1eefe] text-[#2f6bff] grid place-items-center">
                  <Icon className="w-4 h-4" />
                </span>
                <h2 className="text-[15px] font-bold text-[#101828]">{title}</h2>
                <p className="text-[13px] leading-relaxed text-[#475467]">{text}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* FAQ Accordion */}
            <section className="lg:col-span-7 dev-box p-4 sm:p-5">
              <div className="flex items-center gap-2 pb-3 mb-2 border-b border-[#dbe8f6]">
                <BookOpen className="w-4 h-4 text-[#2f6bff]" />
                <h2 className="text-[16px] font-bold text-[#101828]">
                  Frequently Asked Questions
                </h2>
              </div>

              <div className="divide-y divide-[#dbe8f6]">
                {FAQS.map((item, idx) => {
                  const isOpen = openIdx === idx;
                  return (
                    <div key={item.q} className="py-2.5">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenIdx(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between gap-3 text-left text-[13.5px] font-semibold text-[#101828] cursor-pointer py-1"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#667085] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-1.5 text-[13px] leading-relaxed text-[#475467] pr-6">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="min-w-0 lg:col-span-5"><SupportLinks /></div>
            <section className="dev-box p-4 sm:p-5">
              <h2 className="text-[15px] font-semibold text-[#101828]">Kickoff Review Before Starting Work</h2>
              <p className="mt-1.5 text-[13px] text-[#4b5a66] leading-relaxed">
                After accepting a project request, open the project and select the <strong>Kickoff Review</strong> tab. Flag any ambiguous requirement with a Yes/No question before starting development. Client resolutions are saved directly to the brief and published packet version.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
