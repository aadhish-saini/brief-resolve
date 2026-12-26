'use client';

import React from 'react';
import { CheckCircle2, HelpCircle, MessageSquare } from 'lucide-react';
import { AnimatedLogo } from '@/components/ui/AnimatedLogo';
import { BlurHeadline } from './BlurHeadline';
import { useReveal } from './useReveal';
import { useAuthModal } from '@/components/auth/AuthModalContext';

interface FloatingCardConfig {
  id: string;
  left: string;
  top: string;
  delay: string;
  from: string;
  bg: string;
  kind: 'image' | 'logo' | 'message' | 'question' | 'check';
  src?: string;
  alt?: string;
}

// Exact CoreShift #core reference coordinates from files/index.html:
// [[3,18],[15,30],[14,58],[2,68],[86,18],[73,30],[74,58],[87,68]]
const CORE_FLOATING_CARDS: FloatingCardConfig[] = [
  {
    id: 'left-1',
    left: '3%',
    top: '18%',
    delay: '0s',
    from: '-40vw',
    bg: '#fffbeb',
    kind: 'image',
    src: '/icons/requirements.png',
    alt: 'Requirements',
  },
  {
    id: 'left-2',
    left: '15%',
    top: '30%',
    delay: '-0.7s',
    from: '-40vw',
    bg: '#eff6ff',
    kind: 'message',
    alt: 'Client Message',
  },
  {
    id: 'left-3',
    left: '14%',
    top: '58%',
    delay: '-1.4s',
    from: '-40vw',
    bg: '#f0f7ff',
    kind: 'image',
    src: '/icons/verified_brief.png',
    alt: 'Verified Brief',
  },
  {
    id: 'left-4',
    left: '2%',
    top: '68%',
    delay: '-2.1s',
    from: '-40vw',
    bg: '#eff6ff',
    kind: 'question',
    alt: 'Clarifications',
  },
  {
    id: 'right-1',
    left: '86%',
    top: '18%',
    delay: '-2.8s',
    from: '40vw',
    bg: '#f0fdfa',
    kind: 'image',
    src: '/icons/evidence%20check.png',
    alt: 'Evidence Check',
  },
  {
    id: 'right-2',
    left: '73%',
    top: '30%',
    delay: '-3.5s',
    from: '40vw',
    bg: '#f5f3ff',
    kind: 'image',
    src: '/icons/project_scope.png',
    alt: 'Project Scope',
  },
  {
    id: 'right-3',
    left: '74%',
    top: '58%',
    delay: '-4.2s',
    from: '40vw',
    bg: '#f8fafc',
    kind: 'logo',
    alt: 'BriefResolve',
  },
  {
    id: 'right-4',
    left: '87%',
    top: '68%',
    delay: '-4.9s',
    from: '40vw',
    bg: '#f0fdf4',
    kind: 'check',
    alt: 'Approved Scope',
  },
];

export function ProductIntroSection() {
  const { openAuthModal } = useAuthModal();
  const { ref, inView } = useReveal<HTMLElement>({ threshold: 0.2, replay: true });

  return (
    <section
      id="product"
      ref={ref}
      className={`relative w-full min-h-screen flex flex-col items-center justify-center px-5 pt-[100px] pb-[60px] bg-[#f3f5f8] overflow-hidden ${
        inView ? 'br-in' : ''
      }`}
    >
      {/* 8 Floating Portrait Image Cards — exact CoreShift #core positioning & slide-in */}
      {CORE_FLOATING_CARDS.map((card) => (
        <div
          key={card.id}
          aria-hidden="true"
          style={
            {
              left: card.left,
              top: card.top,
              backgroundColor: card.bg,
              '--d': card.delay,
              '--from': card.from,
            } as React.CSSProperties
          }
          className="br-core-ph hidden sm:flex items-center justify-center p-3 select-none"
        >
          {card.kind === 'image' && card.src && (
            <img
              src={card.src}
              alt={card.alt ?? ''}
              className="w-full h-full object-contain drop-shadow-[0_8px_16px_rgba(23,43,77,0.12)]"
            />
          )}

          {card.kind === 'logo' && <AnimatedLogo className="w-16 h-16" />}

          {card.kind === 'message' && (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 px-1">
              <div className="w-10 h-10 rounded-[12px] bg-white shadow-sm grid place-items-center text-[#2563eb]">
                <MessageSquare className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="w-full space-y-1.5 px-1">
                <span className="block h-1.5 w-[90%] mx-auto rounded-full bg-[#bfdbfe]" />
                <span className="block h-1.5 w-[68%] mx-auto rounded-full bg-[#dbeafe]" />
              </div>
            </div>
          )}

          {card.kind === 'question' && (
            <div className="w-12 h-12 rounded-[14px] bg-white shadow-sm grid place-items-center text-[#2563eb]">
              <HelpCircle className="w-6 h-6" strokeWidth={2.2} />
            </div>
          )}

          {card.kind === 'check' && (
            <div className="w-12 h-12 rounded-[14px] bg-white shadow-sm grid place-items-center text-[#16a34a]">
              <CheckCircle2 className="w-6 h-6" strokeWidth={2.2} />
            </div>
          )}
        </div>
      ))}

      {/* Centered Small Floating Icon (.ic: 56x56, rounded 14px, white, soft shadow) */}
      <div className="relative z-10 w-[56px] h-[56px] rounded-[14px] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)] grid place-items-center mb-[20px]">
        <img
          src="/icons/verified_brief.png"
          alt="BriefResolve verified brief"
          className="w-9 h-9 object-contain"
        />
      </div>

      {/* Large Bold Centered Heading */}
      <BlurHeadline
        lines={['Turn Messy Messages', 'Into Clear Project Briefs.']}
        stepMs={28}
        className="relative z-10 text-center font-semibold tracking-[-0.04em] leading-[1.05] text-[#172b4d] text-[clamp(38px,6vw,68px)] max-w-[900px]"
      />

      {/* Short Supporting Description + Single CTA Button */}
      <div className="br-fade relative z-10 text-center">
        <p className="max-w-[460px] mx-auto mt-[16px] mb-[22px] text-[16px] leading-[1.5] text-[#64748b]">
          Transform vague client requests into structured, verified project requirements. Identify
          missing details, ask the right questions, and create briefs your team can confidently
          execute.
        </p>

        <button
          type="button"
          onClick={() => openAuthModal('signup')}
          className="inline-block rounded-[10px] bg-[#2563eb] hover:bg-[#1d4ed8] px-[18px] py-[10px] text-[14px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(37,99,235,0.28)] cursor-pointer"
        >
          Get Started
        </button>
      </div>
    </section>
  );
}
