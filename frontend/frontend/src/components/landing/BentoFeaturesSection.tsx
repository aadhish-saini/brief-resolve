'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CLIENT_REPLY_MARQUEE } from '@/lib/constants/landing-data';
import { BlurHeadline } from './BlurHeadline';
import { useReveal } from './useReveal';

const EXTRACTION_BARS = [42, 74, 56, 94, 68, 86, 48, 80, 62, 90];
const IMPACT_BARS = [
  { label: 'Scope', height: 84, color: 'bg-[#2563eb]' },
  { label: 'Cost', height: 68, color: 'bg-[#172b4d]' },
  { label: 'Timeline', height: 92, color: 'bg-[#14b8a6]' },
  { label: 'Resources', height: 54, color: 'bg-[#3b82f6]' },
  { label: 'Risk', height: 76, color: 'bg-[#22c55e]' },
];

export function BentoFeaturesSection() {
  const { ref, inView } = useReveal<HTMLElement>({ threshold: 0.14 });

  const marqueeLoop = [...CLIENT_REPLY_MARQUEE, ...CLIENT_REPLY_MARQUEE];

  return (
    <section
      id="features"
      ref={ref}
      className={`w-full min-h-screen flex flex-col items-center justify-center px-6 md:px-12 py-24 bg-[#f3f5f8] overflow-x-clip ${
        inView ? 'br-in' : ''
      }`}
    >
      <div className="max-w-[1140px] w-full mx-auto">
        <div className="text-center max-w-[760px] mx-auto">
          <BlurHeadline
            lines={['Everything You Need for', 'a Clear Project Brief.']}
            stepMs={20}
            className="font-semibold tracking-[-0.04em] leading-[1.06] text-[#172b4d] text-[clamp(34px,5vw,60px)]"
          />
          <p className="br-fade mt-4 max-w-[540px] mx-auto text-[15.5px] leading-[1.6] text-[#64748b]">
            From the first client message to the final approved scope, understand every important
            detail before development begins.
          </p>
        </div>

        {/* Alternating 2+1 / 1+2 / 2+1 Bento Grid */}
        <div className="br-fade mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card 1 (span 2): AI Requirement Extraction */}
          <article className="lg:col-span-2 rounded-[22px] bg-white border border-[#e5eaf1] p-6 flex flex-col justify-between overflow-hidden shadow-[0_6px_24px_rgba(23,43,77,0.035)]">
            <div className="relative h-[200px] -mx-6 -mt-6 mb-5 px-6 pt-6 bg-gradient-to-b from-[#f8fbff] to-white border-b border-[#f1f5f9] flex flex-col sm:flex-row items-center gap-6 overflow-hidden">
              {/* Animated Bar Graph */}
              <div className="flex items-end gap-2 h-[126px] shrink-0">
                {EXTRACTION_BARS.map((h, i) => (
                  <span
                    key={i}
                    style={
                      {
                        height: `${h}%`,
                        '--delay': `-${i * 0.24}s`,
                      } as React.CSSProperties
                    }
                    className={`br-bar w-3 rounded-t-[5px] ${
                      i % 3 === 0
                        ? 'bg-[#2563eb]'
                        : i % 3 === 1
                          ? 'bg-[#14b8a6]'
                          : 'bg-[#93c5fd]'
                    }`}
                  />
                ))}
              </div>

              {/* Extracted Requirement Chips */}
              <div className="hidden sm:flex flex-col gap-2.5 flex-1 min-w-0">
                <div className="rounded-[12px] bg-white border border-[#e2e8f0] px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#172b4d] truncate">
                    Cake browsing catalog
                  </span>
                  <span className="rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-bold text-[#15803d]">
                    Confirmed
                  </span>
                </div>
                <div className="rounded-[12px] bg-white border border-[#e2e8f0] px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#172b4d] truncate">
                    WhatsApp order flow
                  </span>
                  <span className="rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-bold text-[#15803d]">
                    Confirmed
                  </span>
                </div>
                <div className="rounded-[12px] bg-white border border-[#e2e8f0] px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#172b4d] truncate">
                    Online payment checkout
                  </span>
                  <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-bold text-[#b45309]">
                    Unclear
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-[20px] font-semibold tracking-[-0.025em] text-[#172b4d]">
                AI Requirement Extraction
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#64748b]">
                Automatically identify and organize requirements from unstructured client messages.
              </p>
            </div>
          </article>

          {/* Card 2 (span 1): Evidence Verification (pulsing ring + cycling notes) */}
          <article className="rounded-[22px] bg-white border border-[#e5eaf1] p-6 flex flex-col justify-between overflow-hidden shadow-[0_6px_24px_rgba(23,43,77,0.035)]">
            <div className="relative h-[200px] -mx-6 -mt-6 mb-5 bg-[#f8fafc] border-b border-[#f1f5f9] overflow-hidden flex items-center justify-center">
              <span className="br-ring absolute w-[190px] h-[190px] rounded-full border border-[#14b8a6]/25" />
              <span
                style={{ animationDelay: '-1.6s' }}
                className="br-ring absolute w-[135px] h-[135px] rounded-full border border-[#22c55e]/25"
              />

              <div
                style={{ '--delay': '0s' } as React.CSSProperties}
                className="br-note absolute inset-x-5 rounded-[13px] bg-white border border-[#e2e8f0] p-3.5 shadow-[0_12px_28px_rgba(23,43,77,0.08)]"
              >
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#15803d] uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Quote
                </div>
                <p className="mt-1.5 text-[12.5px] font-medium text-[#172b4d]">
                  “Customers should browse cakes and order on WhatsApp.”
                </p>
              </div>

              <div
                style={{ '--delay': '2.2s' } as React.CSSProperties}
                className="br-note absolute inset-x-5 rounded-[13px] bg-white border border-[#e2e8f0] p-3.5 shadow-[0_12px_28px_rgba(23,43,77,0.08)]"
              >
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#2563eb] uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  Target Date Matched
                </div>
                <p className="mt-1.5 text-[12.5px] font-medium text-[#172b4d]">
                  “We need a bakery website by 15 February.”
                </p>
              </div>

              <div
                style={{ '--delay': '4.4s' } as React.CSSProperties}
                className="br-note absolute inset-x-5 rounded-[13px] bg-white border border-[#e2e8f0] p-3.5 shadow-[0_12px_28px_rgba(23,43,77,0.08)]"
              >
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#b45309] uppercase">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Needs Clarification
                </div>
                <p className="mt-1.5 text-[12.5px] font-medium text-[#172b4d]">
                  “Maybe add online payments too.”
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-[20px] font-semibold tracking-[-0.025em] text-[#172b4d]">
                Evidence Verification
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#64748b]">
                Every proposed requirement is linked to its original source sentence, helping
                prevent unsupported assumptions.
              </p>
            </div>
          </article>

          {/* Card 3 (span 1): Smart Question Prioritization */}
          <article className="rounded-[22px] bg-white border border-[#e5eaf1] p-6 flex flex-col justify-between overflow-hidden shadow-[0_6px_24px_rgba(23,43,77,0.035)]">
            <div className="h-[200px] -mx-6 -mt-6 mb-5 px-5 py-6 bg-[#f8fafc] border-b border-[#f1f5f9] flex flex-col justify-center gap-2.5">
              <div className="rounded-[11px] bg-white border border-[#fecaca] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xs">
                <span className="text-[12.5px] font-semibold text-[#172b4d] truncate">
                  1. Delivery zones &amp; fees?
                </span>
                <span className="rounded-full bg-[#fee2e2] px-2 py-0.5 text-[10px] font-bold text-[#dc2626] shrink-0">
                  Blocking
                </span>
              </div>
              <div className="rounded-[11px] bg-white border border-[#fde68a] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xs">
                <span className="text-[12.5px] font-semibold text-[#172b4d] truncate">
                  2. Payment gateway needed?
                </span>
                <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-bold text-[#b45309] shrink-0">
                  High
                </span>
              </div>
              <div className="rounded-[11px] bg-white border border-[#e2e8f0] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#475569] truncate">
                  3. Custom brand photography?
                </span>
                <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-bold text-[#64748b] shrink-0">
                  Medium
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-[20px] font-semibold tracking-[-0.025em] text-[#172b4d]">
                Smart Question Prioritization
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#64748b]">
                Identify the questions that matter most by considering project impact and blocked
                decisions.
              </p>
            </div>
          </article>

          {/* Card 4 (span 2): Project Scope & Impact */}
          <article className="lg:col-span-2 rounded-[22px] bg-white border border-[#e5eaf1] p-6 flex flex-col justify-between overflow-hidden shadow-[0_6px_24px_rgba(23,43,77,0.035)]">
            <div className="h-[200px] -mx-6 -mt-6 mb-5 px-6 sm:px-10 bg-gradient-to-br from-[#f8fafc] to-[#eff6ff]/50 border-b border-[#f1f5f9] flex items-center justify-between gap-6 overflow-hidden">
              <div className="hidden sm:flex flex-col items-center shrink-0">
                <img
                  src="/icons/project_scope.png"
                  alt="Project Scope illustration"
                  className="w-[106px] h-[78px] object-contain drop-shadow-[0_12px_22px_rgba(124,58,237,0.18)]"
                />
                <span className="mt-1.5 text-[11px] font-semibold text-[#6d28d9]">
                  Scope Impact Map
                </span>
              </div>

              <div className="flex-1 grid grid-cols-5 gap-3 sm:gap-5 items-end h-[136px]">
                {IMPACT_BARS.map((bar, idx) => (
                  <div key={bar.label} className="flex flex-col items-center gap-2 h-full justify-end">
                    <div className="w-full h-[106px] rounded-[8px] bg-[#e2e8f0]/55 flex items-end overflow-hidden p-1">
                      <span
                        style={
                          {
                            height: `${bar.height}%`,
                            '--delay': `-${idx * 0.35}s`,
                          } as React.CSSProperties
                        }
                        className={`br-bar w-full rounded-[6px] ${bar.color}`}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-[#475569]">{bar.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-[20px] font-semibold tracking-[-0.025em] text-[#172b4d]">
                Project Scope &amp; Impact
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#64748b]">
                Understand how unclear decisions can affect scope, cost, timelines, resources and
                project risk.
              </p>
            </div>
          </article>

          {/* Card 5 (span 2): Client Reply Links (Horizontal Marquee!) */}
          <article className="lg:col-span-2 rounded-[22px] bg-white border border-[#e5eaf1] p-6 flex flex-col justify-between overflow-hidden shadow-[0_6px_24px_rgba(23,43,77,0.035)]">
            <div className="relative h-[200px] -mx-6 -mt-6 mb-5 bg-[#f8fafc] border-b border-[#f1f5f9] flex items-center overflow-hidden">
              <div className="br-marquee-track gap-4 px-4">
                {marqueeLoop.map((item, idx) => (
                  <div
                    key={idx}
                    className="w-[245px] shrink-0 rounded-[14px] bg-white border border-[#e2e8f0] p-4 shadow-[0_8px_22px_rgba(23,43,77,0.06)]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10.5px] font-semibold text-[#64748b] truncate">
                        {item.role}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                          item.tone === 'green'
                            ? 'bg-[#dcfce7] text-[#15803d]'
                            : item.tone === 'amber'
                              ? 'bg-[#fef3c7] text-[#b45309]'
                              : 'bg-[#dbeafe] text-[#1d4ed8]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    </div>
                    <p className="text-[13px] font-medium leading-snug text-[#172b4d]">
                      {item.text}
                    </p>
                  </div>
                ))}
              </div>

              {/* Centered Floating Link Badge */}
              <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-[14px] bg-[#2563eb] text-white shadow-[0_12px_28px_rgba(37,99,235,0.34)] grid place-items-center">
                <Link2 className="w-5 h-5" strokeWidth={2.2} />
              </div>
            </div>

            <div>
              <h3 className="text-[20px] font-semibold tracking-[-0.025em] text-[#172b4d]">
                Client Reply Links
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#64748b]">
                Share a simple reply link so clients can answer clarification questions without
                creating an account.
              </p>
            </div>
          </article>

          {/* Card 6 (span 1): Human Approval (Circular Orbit!) */}
          <article className="rounded-[22px] bg-white border border-[#e5eaf1] p-6 flex flex-col justify-between overflow-hidden shadow-[0_6px_24px_rgba(23,43,77,0.035)]">
            <div className="relative h-[200px] -mx-6 -mt-6 mb-5 bg-[#f8fafc] border-b border-[#f1f5f9] flex items-center justify-center overflow-hidden">
              <div className="absolute w-[152px] h-[152px] rounded-full border border-dashed border-[#cbd5e1]" />

              <div className="br-orbit absolute w-[152px] h-[152px]">
                {[
                  { deg: 0, label: 'Draft', bg: 'bg-[#eff6ff] text-[#2563eb]' },
                  { deg: 90, label: 'Check', bg: 'bg-[#fef3c7] text-[#b45309]' },
                  { deg: 180, label: 'Verify', bg: 'bg-[#f0fdfa] text-[#0f766e]' },
                  { deg: 270, label: 'Approve', bg: 'bg-[#dcfce7] text-[#15803d]' },
                ].map((chip) => (
                  <div
                    key={chip.label}
                    style={{
                      transform: `rotate(${chip.deg}deg) translateY(-76px)`,
                    }}
                    className="absolute inset-0 m-auto w-fit h-fit"
                  >
                    <span
                      className={`br-orbit-item-inner inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm border border-white ${chip.bg}`}
                    >
                      {chip.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="relative z-10 w-14 h-14 rounded-[16px] bg-white border border-[#bbf7d0] shadow-[0_12px_26px_rgba(34,197,94,0.18)] grid place-items-center text-[#16a34a]">
                <CheckCircle2 className="w-7 h-7" strokeWidth={2.2} />
              </div>
            </div>

            <div>
              <h3 className="text-[20px] font-semibold tracking-[-0.025em] text-[#172b4d]">
                Human Approval
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#64748b]">
                Keep the project owner in control. AI proposes requirements, while the responsible
                person reviews and approves them.
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
