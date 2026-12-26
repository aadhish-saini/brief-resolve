'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { BlurHeadline } from './BlurHeadline';
import { useReveal } from './useReveal';
import { useAuthModal } from '@/components/auth/AuthModalContext';

export function FinalCtaSection() {
  const { openAuthModal } = useAuthModal();
  const { ref, inView } = useReveal<HTMLElement>({ threshold: 0.2 });

  return (
    <section
      id="get-started"
      ref={ref}
      className={`w-full px-6 md:px-12 py-24 bg-[#f3f5f8] ${inView ? 'br-in' : ''}`}
    >
      <div className="relative max-w-[1140px] mx-auto rounded-[32px] bg-[#172b4d] text-white px-6 sm:px-12 py-20 sm:py-24 text-center overflow-hidden shadow-[0_26px_70px_rgba(23,43,77,0.18)]">
        {/* Subtle ambient accent glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-36 right-[8%] w-[360px] h-[360px] rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.42),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-36 left-[8%] w-[320px] h-[320px] rounded-full bg-[radial-gradient(circle,rgba(20,184,166,0.28),transparent_70%)]"
        />

        <div className="relative z-10 max-w-[740px] mx-auto">
          <BlurHeadline
            lines={['Build With Clarity.', 'Deliver With Confidence.']}
            stepMs={22}
            className="font-semibold tracking-[-0.04em] leading-[1.06] text-white text-[clamp(34px,5vw,60px)]"
          />

          <p className="br-fade mt-5 max-w-[560px] mx-auto text-[15.5px] sm:text-[17px] leading-[1.65] text-slate-300">
            Stop guessing what your clients mean. Start every project with requirements your team
            understands and your client has reviewed.
          </p>

          <div className="br-fade mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-[11px] bg-[#2563eb] hover:bg-[#3b82f6] px-6 py-3.5 text-[14px] font-semibold text-white shadow-[0_12px_28px_rgba(37,99,235,0.34)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <span>Get Started with BriefResolve</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#features"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-[11px] bg-white/10 hover:bg-white/18 border border-white/15 px-6 py-3.5 text-[14px] font-semibold text-white transition-all duration-200"
            >
              Explore Features
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
