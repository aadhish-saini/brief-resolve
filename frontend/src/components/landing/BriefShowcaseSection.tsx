'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Quote,
  TrendingUp,
} from 'lucide-react';
import { APPROVAL_STATUS_ITEMS, SHOWCASE_CARDS } from '@/lib/constants/landing-data';
import { BlurHeadline } from './BlurHeadline';
import { useReveal } from './useReveal';

const TONE_META = {
  green: {
    pill: 'bg-[#dcfce7] text-[#15803d]',
    border: 'border-[#bbf7d0]',
    Icon: CheckCircle2,
  },
  amber: {
    pill: 'bg-[#fef3c7] text-[#b45309]',
    border: 'border-[#fde68a]',
    Icon: AlertTriangle,
  },
  blue: {
    pill: 'bg-[#dbeafe] text-[#1d4ed8]',
    border: 'border-[#93c5fd]',
    Icon: FileCheck2,
  },
  navy: {
    pill: 'bg-[#e2e8f0] text-[#172b4d]',
    border: 'border-[#cbd5e1]',
    Icon: TrendingUp,
  },
  teal: {
    pill: 'bg-[#ccfbf1] text-[#0f766e]',
    border: 'border-[#99f6e4]',
    Icon: Quote,
  },
};

export function BriefShowcaseSection() {
  const { ref, inView } = useReveal<HTMLElement>({ threshold: 0.25 });
  const [centerIdx, setCenterIdx] = useState(2); // Center on Project Brief initially

  function step(delta: number) {
    setCenterIdx((prev) => (prev + delta + SHOWCASE_CARDS.length) % SHOWCASE_CARDS.length);
  }

  return (
    <section
      id="showcase"
      ref={ref}
      className={`relative w-full min-h-screen flex flex-col items-center justify-center px-6 md:px-12 py-24 bg-[#f3f5f8] overflow-x-clip ${
        inView ? 'br-in br-showcase-open' : ''
      }`}
    >
      <div className="max-w-[1160px] w-full mx-auto text-center">
        <BlurHeadline
          lines={['Every Detail.', 'Clearly Documented.']}
          stepMs={24}
          className="font-semibold tracking-[-0.04em] leading-[1.06] text-[#172b4d] text-[clamp(34px,5vw,60px)]"
        />
        <p className="br-fade mt-4 max-w-[540px] mx-auto text-[15.5px] leading-[1.6] text-[#64748b]">
          Bring requirements, decisions and supporting evidence together in one structured project
          brief.
        </p>

        {/* CoreShift Envelope Sleeve + Stacked Fanned Floating Deck */}
        <div className="relative w-full h-[380px] sm:h-[400px] mt-12">
          {SHOWCASE_CARDS.map((card, i) => {
            const total = SHOWCASE_CARDS.length;
            let offset = i - centerIdx;
            if (offset > Math.floor(total / 2)) offset -= total;
            if (offset < -Math.floor(total / 2)) offset += total;

            const isCenter = offset === 0;
            const meta = TONE_META[card.tone];
            const Icon = meta.Icon;

            const desktopTransform = inView
              ? `translate(${offset * 215}px, ${offset * offset * 14}px) rotate(${offset * 6.5}deg) scale(${
                  isCenter ? 1.04 : Math.max(0.86, 1 - Math.abs(offset) * 0.06)
                })`
              : `translateY(80px) rotate(4deg) scale(0.95)`;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setCenterIdx(i)}
                aria-label={`Focus ${card.tag}`}
                style={{
                  transform: desktopTransform,
                  opacity: inView ? (Math.abs(offset) > 2 ? 0 : isCenter ? 1 : Math.abs(offset) === 1 ? 0.88 : 0.56) : 0,
                  zIndex: isCenter ? 30 : 20 - Math.abs(offset),
                }}
                className={`hidden md:flex absolute left-1/2 top-[22px] -ml-[150px] w-[300px] h-[320px] rounded-[22px] bg-white border ${meta.border} p-6 text-left flex-col justify-between shadow-[0_20px_48px_rgba(23,43,77,0.1)] transition-all duration-700 ease-[cubic-bezier(0.35,1.18,0.5,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]`}
              >
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.04em] ${meta.pill}`}
                  >
                    <Icon className="w-3.5 h-3.5" strokeWidth={2.2} />
                    {card.tag}
                  </span>

                  <h3 className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-[#172b4d]">
                    {card.title}
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-[#64748b]">{card.subtitle}</p>

                  <ul className="mt-4 space-y-2">
                    {card.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-[13px] font-medium text-[#334155]"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb] mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {card.quote && (
                    <blockquote className="mt-3 rounded-[10px] bg-[#f8fafc] border-l-2 border-[#14b8a6] px-3 py-2 text-[12px] text-[#475569]">
                      {card.quote}
                    </blockquote>
                  )}
                </div>

                <div className="pt-3 border-t border-[#f1f5f9] flex items-center justify-between text-[11.5px] font-semibold text-[#64748b]">
                  <span>{card.statusLabel}</span>
                  <span className="text-[#2563eb]">{isCenter ? 'Focused' : 'View'}</span>
                </div>
              </button>
            );
          })}

          {/* Mobile Active Card */}
          {(() => {
            const card = SHOWCASE_CARDS[centerIdx];
            const meta = TONE_META[card.tone];
            const Icon = meta.Icon;
            return (
              <div
                className={`md:hidden mx-auto max-w-[330px] h-[320px] rounded-[22px] bg-white border ${meta.border} p-6 text-left flex flex-col justify-between shadow-[0_20px_48px_rgba(23,43,77,0.1)]`}
              >
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase ${meta.pill}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {card.tag}
                  </span>
                  <h3 className="mt-4 text-[18px] font-semibold text-[#172b4d]">{card.title}</h3>
                  <p className="mt-0.5 text-[12.5px] text-[#64748b]">{card.subtitle}</p>
                  <ul className="mt-4 space-y-2">
                    {card.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-[13px] text-[#334155]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb] mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  {card.quote && (
                    <blockquote className="mt-3 rounded-[10px] bg-[#f8fafc] border-l-2 border-[#14b8a6] px-3 py-2 text-[12px] text-[#475569]">
                      {card.quote}
                    </blockquote>
                  )}
                </div>
                <span className="pt-3 border-t border-[#f1f5f9] text-[11.5px] font-semibold text-[#64748b]">
                  {card.statusLabel}
                </span>
              </div>
            );
          })()}

          {/* Envelope Sleeve Reveal Element (CoreShift .env inspired) */}
          <div
            aria-hidden="true"
            className="br-envelope hidden md:block pointer-events-none absolute left-1/2 top-[185px] -translate-x-1/2 w-[360px] h-[210px] z-40"
          >
            <div
              className="absolute inset-0 bg-[#2563eb] rounded-b-[16px]"
              style={{ clipPath: 'polygon(0 0, 100% 0, 50% 68%)' }}
            />
            <div
              className="absolute inset-0 bg-white rounded-b-[16px] shadow-[0_20px_40px_rgba(23,43,77,0.12)]"
              style={{ clipPath: 'polygon(0 0, 50% 54%, 100% 0, 100% 100%, 0 100%)' }}
            />
          </div>
        </div>

        {/* Deck Controls */}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous brief card"
            className="w-10 h-10 rounded-[12px] bg-white border border-[#e2e8f0] hover:bg-[#eff6ff] hover:border-[#2563eb] text-[#172b4d] grid place-items-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer shadow-xs"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[12.5px] font-semibold text-[#64748b] tabular-nums min-w-[46px]">
            {centerIdx + 1} / {SHOWCASE_CARDS.length}
          </span>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next brief card"
            className="w-10 h-10 rounded-[12px] bg-white border border-[#e2e8f0] hover:bg-[#eff6ff] hover:border-[#2563eb] text-[#172b4d] grid place-items-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer shadow-xs"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Approval Status Pill Row */}
        <div className="mt-10 inline-flex flex-wrap items-center justify-center gap-3 rounded-[16px] bg-white border border-[#e2e8f0] px-5 py-3 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#172b4d]">
            Approval Status:
          </span>
          {APPROVAL_STATUS_ITEMS.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#15803d]"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#22c55e]" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
