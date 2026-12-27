import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { SiteFooter } from '@/components/layout/SiteFooter';

export interface LegalSection {
  id: string;
  number: string;
  title: string;
  content: React.ReactNode;
}

interface LegalPageLayoutProps {
  title: string;
  description: string;
  lastUpdated: string;
  activeDoc: 'terms' | 'privacy';
  sections: LegalSection[];
}

/**
 * Shared layout matching the exact BriefResolve landing page design system
 * (`landing.css` tokens: #f3f5f8 mist bg, #fff surface, #172b4d ink, #53647b muted,
 * #2563eb primary blue, #0f766e/#eefbf8 teal accent, #dce5ef border, 18px radius).
 */
export function LegalPageLayout({
  title,
  description,
  lastUpdated,
  activeDoc,
  sections,
}: LegalPageLayoutProps) {
  return (
    <div
      className="min-h-screen w-full text-[#172b4d] flex flex-col"
      style={{
        background: 'radial-gradient(ellipse 65% 40% at 50% 0%, #f4f8ff 0%, #f3f5f8 70%)',
      }}
    >
      {/* Floating Header matching Landing Page .marketing-nav */}
      <div className="sticky top-0 z-30 w-full px-3 sm:px-5 pt-3.5">
        <header
          className="max-w-[950px] mx-auto px-3 sm:px-4 h-[56px] flex items-center justify-between gap-3 rounded-[15px] border border-[#ecf0f5] bg-[#fffffff5] backdrop-blur-md"
          style={{ boxShadow: '0 6px 24px #172b4d14' }}
        >
          <BrandLogo href="/" size="sm" />

          <nav aria-label="Legal navigation" className="flex items-center gap-0.5 sm:gap-2 text-[12.5px] sm:text-[13px] font-bold shrink-0">
            <Link
              href="/terms"
              aria-current={activeDoc === 'terms' ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center px-1.5 sm:px-3 rounded-[9px] transition-colors ${
                activeDoc === 'terms'
                  ? 'bg-[#eff6ff] text-[#2563eb]'
                  : 'text-[#465873] hover:text-[#2563eb] hover:bg-[#f6f9fe]'
              }`}
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              aria-current={activeDoc === 'privacy' ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center px-1.5 sm:px-3 rounded-[9px] transition-colors ${
                activeDoc === 'privacy'
                  ? 'bg-[#eff6ff] text-[#2563eb]'
                  : 'text-[#465873] hover:text-[#2563eb] hover:bg-[#f6f9fe]'
              }`}
            >
              Privacy
            </Link>
            <Link
              href="/register"
              className="hidden sm:inline-flex items-center justify-center h-[38px] px-3.5 rounded-[10px] bg-[#172b4d] hover:bg-[#1d4ed8] text-white text-[13px] font-bold transition-colors whitespace-nowrap"
            >
              Get started
            </Link>
          </nav>
        </header>
      </div>

      {/* Main Legal Content */}
      <main className="flex-1 w-full max-w-[860px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-[13.5px] font-semibold text-[#1c57c3] hover:text-[#1d4ed8] hover:underline mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to BriefResolve
        </Link>

        <article
          className="rounded-[18px] bg-white border border-[#dce5ef] overflow-hidden"
          style={{ boxShadow: '0 12px 34px #172b4d0b' }}
        >
          {/* Document Header */}
          <div
            className="px-6 sm:px-10 py-8 sm:py-9 border-b border-[#dce5ef]"
            style={{
              background: 'radial-gradient(ellipse 65% 110% at 50% 0%, #eff6ff 0%, #ffffff 78%)',
            }}
          >
            <h1 className="font-display text-[28px] sm:text-[38px] font-bold tracking-[-0.036em] leading-[1.12] text-[#172b4d]">
              {title}
            </h1>
            <p className="mt-2 text-sm font-medium text-[#53647b]">Last updated {lastUpdated}</p>
            <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#53647b] max-w-[64ch]">
              {description}
            </p>
          </div>

          {/* Quick Section Index */}
          <nav
            aria-label="Document sections"
            className="px-6 sm:px-10 py-5 border-b border-[#dce5ef] bg-[#f8fbff]"
          >
            <p className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#64748b] mb-3">
              Contents
            </p>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[13.5px]">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="inline-flex min-h-10 items-center text-[#465873] hover:text-[#2563eb] hover:underline transition-colors"
                  >
                    <span className="text-[#2563eb] font-bold mr-1.5 tabular-nums">
                      {s.number}.
                    </span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* Numbered Sections */}
          <div className="px-6 sm:px-10 py-8 sm:py-9 divide-y divide-[#dce5ef]">
            {sections.map((s) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 py-6 first:pt-0 last:pb-0">
                <h2 className="font-display text-[19px] sm:text-[21px] font-bold tracking-[-0.025em] text-[#172b4d] mb-2.5 flex items-baseline gap-2">
                  <span className="text-[#2563eb] tabular-nums">{s.number}.</span>
                  <span>{s.title}</span>
                </h2>
                <div className="space-y-3 text-[14.5px] sm:text-[15px] leading-[1.68] text-[#53647b] [&_a]:text-blue-800 [&_a]:underline [&_a]:underline-offset-2">
                  {s.content}
                </div>
              </section>
            ))}
          </div>
        </article>

      </main>
      <SiteFooter />
    </div>
  );
}
