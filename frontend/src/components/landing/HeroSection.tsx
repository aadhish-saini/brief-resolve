'use client';

import React, { useEffect, useState } from 'react';
import { HelpCircle, MessageSquare } from 'lucide-react';
import { BlurHeadline } from './BlurHeadline';
import { useAuthModal } from '@/components/auth/AuthModalContext';

export function HeroSection() {
  const { openAuthModal } = useAuthModal();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <section
      id="hero"
      className={`relative w-full min-h-screen flex flex-col items-center justify-center px-6 md:px-12 pt-28 pb-16 bg-white overflow-x-clip ${
        mounted ? 'br-in' : ''
      }`}
    >
      {/* Desktop & Tablet Connected SVG Node Map (CoreShift #map style) */}
      <div
        aria-label="Connected workflow transforming a client message into a verified brief"
        className="hidden md:block relative w-full max-w-[820px] h-[270px] mx-auto mb-6"
      >
        {/* Animated SVG connection paths */}
        <svg
          viewBox="0 0 820 270"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full fill-none stroke-[#d8e0ea]"
          strokeWidth="1.5"
        >
          <path className="br-draw-path" d="M68 135 H752" />
          <path className="br-draw-path" d="M180 56 L275 135 L195 206" />
          <path className="br-draw-path" d="M640 56 L545 135 L625 206" />
        </svg>

        {/* Node 1: Client Message (far left) */}
        <div
          style={{ left: '8%', top: '50%', '--delay': '0.05s' } as React.CSSProperties}
          className="br-node-pop absolute flex flex-col items-center"
        >
          <div className="w-[62px] h-[62px] rounded-[16px] bg-white border border-[#e2e8f0] shadow-[0_14px_32px_rgba(23,43,77,0.1)] grid place-items-center text-[#2563eb]">
            <MessageSquare className="w-6 h-6" strokeWidth={2} />
          </div>
          <span className="mt-2 text-[11px] font-semibold text-[#475569] whitespace-nowrap">
            Client Message
          </span>
        </div>

        {/* Node 2: Requirements Illustration (top-left) */}
        <div
          style={{ left: '22%', top: '20%', '--delay': '0.18s' } as React.CSSProperties}
          className="br-node-pop absolute flex flex-col items-center"
        >
          <img
            src="/icons/requirements.png"
            alt="Requirements illustration"
            className="w-[82px] h-[62px] object-contain drop-shadow-[0_12px_22px_rgba(245,158,11,0.18)] select-none"
          />
          <span className="mt-1 text-[11px] font-semibold text-[#b45309] whitespace-nowrap">
            Requirements
          </span>
        </div>

        {/* Node 3: Clarifications (bottom-left) */}
        <div
          style={{ left: '23.5%', top: '76%', '--delay': '0.3s' } as React.CSSProperties}
          className="br-node-pop absolute flex flex-col items-center"
        >
          <div className="w-[56px] h-[56px] rounded-[15px] bg-[#eff6ff] border border-[#bfdbfe] shadow-[0_12px_26px_rgba(37,99,235,0.14)] grid place-items-center text-[#2563eb]">
            <HelpCircle className="w-6 h-6" strokeWidth={2.2} />
          </div>
          <span className="mt-1.5 text-[11px] font-semibold text-[#2563eb] whitespace-nowrap">
            Clarifications
          </span>
        </div>

        {/* Central Focal Node: Verified Brief Illustration */}
        <div
          style={{ left: '50%', top: '50%', '--delay': '0.12s' } as React.CSSProperties}
          className="br-node-pop absolute z-10 flex flex-col items-center"
        >
          <img
            src="/icons/verified_brief.png"
            alt="Verified Brief illustration"
            className="w-[152px] h-[142px] object-contain drop-shadow-[0_22px_40px_rgba(37,99,235,0.24)] select-none"
          />
          <span className="mt-2 text-[12px] font-semibold text-[#172b4d] bg-white/90 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            Verified Brief
          </span>
        </div>

        {/* Node 5: Evidence Check Illustration (top-right) */}
        <div
          style={{ left: '78%', top: '20%', '--delay': '0.24s' } as React.CSSProperties}
          className="br-node-pop absolute flex flex-col items-center"
        >
          <img
            src="/icons/evidence%20check.png"
            alt="Evidence Check illustration"
            className="w-[90px] h-[62px] object-contain drop-shadow-[0_12px_22px_rgba(20,184,166,0.2)] select-none"
          />
          <span className="mt-1 text-[11px] font-semibold text-[#0f766e] whitespace-nowrap">
            Evidence Check
          </span>
        </div>

        {/* Node 6: Project Scope Illustration (bottom-right) */}
        <div
          style={{ left: '77%', top: '76%', '--delay': '0.36s' } as React.CSSProperties}
          className="br-node-pop absolute flex flex-col items-center"
        >
          <img
            src="/icons/project_scope.png"
            alt="Project Scope illustration"
            className="w-[88px] h-[62px] object-contain drop-shadow-[0_12px_22px_rgba(124,58,237,0.18)] select-none"
          />
          <span className="mt-1 text-[11px] font-semibold text-[#6d28d9] whitespace-nowrap">
            Project Scope
          </span>
        </div>
      </div>

      {/* Mobile Clean Illustration Layout (zero overlap, proportional) */}
      <div className="md:hidden w-full max-w-[360px] mx-auto mb-7 flex flex-col items-center gap-4">
        <div
          style={{ '--delay': '0s' } as React.CSSProperties}
          className="br-float-gentle flex flex-col items-center"
        >
          <img
            src="/icons/verified_brief.png"
            alt="Verified Brief illustration"
            className="w-[118px] h-[110px] object-contain drop-shadow-[0_16px_30px_rgba(37,99,235,0.2)] select-none"
          />
          <span className="mt-1 text-[11.5px] font-semibold text-[#172b4d]">Verified Brief</span>
        </div>
        <div className="w-full grid grid-cols-3 gap-2 items-end">
          <div className="flex flex-col items-center">
            <img
              src="/icons/requirements.png"
              alt="Requirements illustration"
              className="w-[64px] h-[48px] object-contain select-none"
            />
            <span className="mt-1 text-[10px] font-semibold text-[#b45309]">Requirements</span>
          </div>
          <div className="flex flex-col items-center">
            <img
              src="/icons/evidence%20check.png"
              alt="Evidence Check illustration"
              className="w-[70px] h-[48px] object-contain select-none"
            />
            <span className="mt-1 text-[10px] font-semibold text-[#0f766e]">Evidence Check</span>
          </div>
          <div className="flex flex-col items-center">
            <img
              src="/icons/project_scope.png"
              alt="Project Scope illustration"
              className="w-[68px] h-[48px] object-contain select-none"
            />
            <span className="mt-1 text-[10px] font-semibold text-[#6d28d9]">Project Scope</span>
          </div>
        </div>
      </div>

      {/* Badge */}
      <div className="br-fade inline-flex items-center gap-2 rounded-full bg-[#eff6ff] border border-[#bfdbfe] px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#2563eb] mb-5">
        <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb]" />
        Clarity Before Development
      </div>

      {/* Blur-reveal Main Heading */}
      <BlurHeadline
        as="h1"
        lines={['Turn Messy Messages', 'Into Clear Project Briefs.']}
        stepMs={22}
        className="max-w-[900px] text-center font-semibold tracking-[-0.04em] leading-[1.05] text-[#172b4d] text-[clamp(36px,5.8vw,68px)]"
      />

      {/* Supporting text & CTAs */}
      <div className="br-fade text-center max-w-[640px] mx-auto">
        <p className="mt-5 text-[15.5px] sm:text-[17px] leading-[1.6] text-[#64748b]">
          Transform vague client requests into structured, verified project requirements. Identify
          missing details, ask the right questions, and create briefs your team can confidently
          execute.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-[11px] bg-[#2563eb] hover:bg-[#1d4ed8] px-6 py-3 text-[14px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(37,99,235,0.28)] cursor-pointer"
          >
            Start Building Clear Briefs
          </button>
          <a
            href="#how-it-works"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-[11px] bg-white border border-[#dbe3ee] hover:bg-[#f8fafc] px-6 py-3 text-[14px] font-semibold text-[#172b4d] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(15,23,42,0.06)]"
          >
            Explore How It Works
          </a>
        </div>
      </div>
    </section>
  );
}
