import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Layers } from 'lucide-react';

interface RoutePlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
  routePath: string;
  nextStepLabel?: string;
  nextStepHref?: string;
  backLabel?: string;
  backHref?: string;
}

export function RoutePlaceholder({
  eyebrow,
  title,
  description,
  routePath,
  nextStepLabel,
  nextStepHref,
  backLabel = 'Back to Landing Page',
  backHref = '/',
}: RoutePlaceholderProps) {
  return (
    <div className="max-w-2xl mx-auto py-12 px-6">
      <div className="rounded-2xl border border-line bg-white p-8 sm:p-10 shadow-xs">
        <div className="inline-flex items-center gap-2 rounded-full bg-brand-soft border border-brand-border px-3 py-1 text-[12px] font-medium text-brand-dark mb-5">
          <Layers className="w-3.5 h-3.5" />
          <span>{eyebrow}</span>
        </div>

        <h1 className="text-[28px] sm:text-[32px] leading-tight font-semibold tracking-[-0.025em] text-ink">
          {title}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">{description}</p>

        <div className="mt-6 rounded-xl bg-surface-alt border border-line px-4 py-3 text-[13px] text-ink-soft flex flex-wrap items-center justify-between gap-2">
          <span>Scaffolded App Route</span>
          <code className="font-mono text-[12px] font-medium text-brand-dark bg-white border border-line px-2 py-0.5 rounded-md">
            {routePath}
          </code>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-[13px] font-semibold text-ink hover:bg-surface-alt transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-muted" />
            {backLabel}
          </Link>

          {nextStepLabel && nextStepHref && (
            <Link
              href={nextStepHref}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-brand-dark transition-colors shadow-xs"
            >
              {nextStepLabel}
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
