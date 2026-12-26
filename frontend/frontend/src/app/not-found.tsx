import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center px-6 bg-surface-alt text-center">
      <BrandLogo className="mb-8" />
      <p className="text-[12px] font-semibold tracking-[0.14em] uppercase text-brand mb-3">
        404 · Not Found
      </p>
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
        This page could not be found
      </h1>
      <p className="mt-3 text-[15px] text-muted max-w-md leading-relaxed">
        The route you requested does not exist or may have moved as part of the new BriefResolve architecture.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-[14px] font-semibold text-white shadow-sm hover:bg-brand-dark transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </Link>
    </div>
  );
}
