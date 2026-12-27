import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SupportLinks } from '@/components/layout/SupportLinks';
import { BrandLogo } from '@/components/ui/BrandLogo';

export const metadata: Metadata = { title: 'Help and support | BriefResolve' };

export default function HelpPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-5 py-3 sm:px-8"><BrandLogo href="/" /></div>
      </header>
      <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-6 px-5 py-10 sm:px-8 sm:py-14">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Help and support</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/#how-it-works" className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-400 sm:p-7">
            <h2 className="text-lg font-bold">Work with a brief</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">See how a client request moves through clarification, review and developer handoff.</p>
          </Link>
          <Link href="/docs/api" className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-400 sm:p-7">
            <h2 className="text-lg font-bold">Connect an integration</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">Get the API reference and Postman collection.</p>
          </Link>
        </div>
        <SupportLinks />
      </main>
      <SiteFooter />
    </div>
  );
}
