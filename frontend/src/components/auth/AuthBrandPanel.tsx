import React from 'react';
import { FileCheck2, HelpCircle, Sparkles } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';

const FEATURE_HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: 'Extract Requirements',
    description: 'Get clear, structured requirements from client messages.',
  },
  {
    icon: HelpCircle,
    title: 'Clarify with Confidence',
    description: 'Ask smart questions and resolve ambiguities.',
  },
  {
    icon: FileCheck2,
    title: 'Deliver Perfect Briefs',
    description: 'Create actionable project briefs in minutes.',
  },
];

export function AuthBrandPanel() {
  return (
    <aside className="relative w-full lg:w-[44%] bg-[#F4F8FD] lg:border-r border-[#E4ECF5] px-6 sm:px-10 lg:px-12 xl:px-16 py-8 lg:py-10 flex flex-col justify-between gap-10">
      {/* Top: Brand Logo */}
      <div>
        <BrandLogo href="/" />
      </div>

      {/* Center: Heading, tagline, and 3 feature highlights */}
      <div className="max-w-[440px]">
        <h1 className="text-[28px] sm:text-[34px] lg:text-[38px] leading-[1.15] tracking-[-0.03em] font-semibold text-[#0F1B46]">
          Turn unclear client messages into structured{' '}
          <span className="text-[#2563EB]">project briefs</span>
        </h1>

        <p className="mt-4 text-[15px] leading-[1.6] text-[#475569]">
          Powered by AI. Built for seamless collaboration.
        </p>

        <ul className="mt-8 hidden sm:flex flex-col gap-5" aria-label="BriefResolve highlights">
          {FEATURE_HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-[12px] bg-white border border-[#DCE6F2] text-[#2563EB] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(15,27,70,0.04)]">
                <Icon className="w-[19px] h-[19px]" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[14.5px] leading-[20px] font-semibold text-[#0F1B46]">
                  {title}
                </h2>
                <p className="mt-0.5 text-[13.5px] leading-[19px] text-[#64748B]">
                  {description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom: Minimal Verified Brief Illustration (desktop/tablet) */}
      <div className="hidden lg:flex items-center gap-4 pt-4">
        <div className="w-20 h-20 rounded-[14px] bg-white border border-[#DCE6F2] p-2.5 flex items-center justify-center shadow-[0_6px_18px_rgba(15,27,70,0.05)] shrink-0">
          <img
            src="/icons/verified_brief.png"
            alt="Verified brief document illustration"
            className="w-full h-full object-contain select-none"
          />
        </div>
        <div className="min-w-0 max-w-[260px]">
          <p className="text-[13px] font-semibold text-[#0F1B46]">
            Evidence-backed briefs
          </p>
          <p className="mt-0.5 text-[12.5px] leading-[18px] text-[#64748B]">
            Every requirement stays linked to the client&apos;s original words.
          </p>
        </div>
      </div>
    </aside>
  );
}
