'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { AnimatedLogo } from '@/components/ui/AnimatedLogo';
import { useReveal } from './useReveal';

interface ArcStage {
  id: string;
  title: string;
  description: string;
  accent: string;
  image?: string;
}

const ARC_STAGES: ArcStage[] = [
  {
    id: 'paste',
    title: '01 — Paste Request',
    description: 'The user submits the original client message.',
    accent: '#2563eb',
  },
  {
    id: 'extract',
    title: '02 — Extract Requirements',
    description: 'AI identifies confirmed, unclear and missing details.',
    accent: '#d97706',
    image: '/icons/requirements.png',
  },
  {
    id: 'prioritize',
    title: '03 — Prioritize Questions',
    description:
      'BriefResolve identifies the most important decisions that could block project planning.',
    accent: '#14b8a6',
    image: '/icons/evidence%20check.png',
  },
  {
    id: 'verify',
    title: '04 — Verify Brief',
    description: 'The project owner reviews and approves the structured requirements.',
    accent: '#172b4d',
    image: '/icons/verified_brief.png',
  },
];

// CoreShift #tools reference arc rotation for 4 workflow stages
export function WorkflowArcSection() {
  const { ref, inView } = useReveal<HTMLElement>({ threshold: 0.2, replay: true });
  const [activeIndex, setActiveIndex] = useState(0);
  const [gap, setGap] = useState(150);
  const [isNarrow, setIsNarrow] = useState(false);

  const recalcLayout = useCallback(() => {
    const w = window.innerWidth;
    setGap(Math.min(150, w / 5.5));
    setIsNarrow(w < 500);
  }, []);

  useEffect(() => {
    recalcLayout();
    window.addEventListener('resize', recalcLayout);
    return () => window.removeEventListener('resize', recalcLayout);
  }, [recalcLayout]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ARC_STAGES.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, []);

  const current = ARC_STAGES[activeIndex];

  return (
    <section
      id="how-it-works"
      ref={ref}
      className={`w-full min-h-screen flex flex-col items-center justify-center px-5 pt-[100px] pb-[60px] bg-[#f3f5f8] overflow-hidden ${
        inView ? 'br-in' : ''
      }`}
    >
      {/* Large White Rounded Rectangular Container (exact CoreShift #tools .panel) */}
      <div className="br-fade w-full max-w-[1000px] bg-white rounded-[24px] pt-[60px] pb-[34px] px-4 flex flex-col items-center text-center shadow-[0_8px_32px_rgba(23,43,77,0.04)] overflow-hidden">
        {/* Centered Small Icon (.ic: 56x56) */}
        <div className="w-[56px] h-[56px] rounded-[14px] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)] grid place-items-center mb-[20px]">
          <AnimatedLogo className="w-10 h-10" />
        </div>

        {/* Large Bold Centered Heading */}
        <h2 className="max-w-[560px] font-semibold tracking-[-0.04em] leading-[1.06] text-[#172b4d] text-[clamp(28px,4vw,44px)]">
          From Messy Messages to Clear Decisions.
        </h2>

        {/* Animated Integration-Style Arc Card Composition (exact CoreShift #arc / .tool) */}
        <div className="relative h-[230px] w-full">
          {ARC_STAGES.map((stage, i) => {
            // Map 4 stages to symmetric centered arc offsets: -1, 0, +1, +2
            const raw = (i - activeIndex + ARC_STAGES.length + 1) % ARC_STAGES.length;
            const o = raw - 1; // yields -1, 0, 1, 2
            const isActive = o === 0;
            const opacity = isNarrow && Math.abs(o) > 1 ? 0.3 : 1;

            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={stage.title}
                aria-pressed={isActive}
                style={{
                  transform: `translate(${o * gap}px, ${o * o * 16}px) rotate(${o * 13}deg)`,
                  opacity,
                  zIndex: isActive ? 20 : 10 - Math.abs(o),
                  backgroundColor: isActive ? '#ffffff' : '#f6f7f9',
                  boxShadow: isActive
                    ? '0 18px 36px rgba(23, 43, 77, 0.12)'
                    : '0 6px 18px rgba(23, 43, 77, 0.04)',
                }}
                className="br-arc-tool cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
              >
                {stage.image ? (
                  <img
                    src={stage.image}
                    alt={stage.title}
                    className="w-[62px] h-[52px] object-contain select-none"
                  />
                ) : (
                  <MessageSquareText
                    className="w-9 h-9"
                    style={{ color: stage.accent }}
                    strokeWidth={2}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Item Displayed Directly Below the Arc (exact CoreShift #tn + #td) */}
        <b className="font-display text-[17px] font-semibold text-[#172b4d]">{current.title}</b>
        <p className="mt-1.5 max-w-[460px] text-[14.5px] leading-[1.5] text-[#64748b] min-h-[44px]">
          {current.description}
        </p>
      </div>
    </section>
  );
}
