import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { BrandLogo } from '@/components/ui/BrandLogo';

export const metadata: Metadata = {
  title: 'API documentation | BriefResolve',
  description: 'Use the BriefResolve API to create and finalize briefs from your own tools.',
};

export default function ApiDocsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-5 py-3 sm:px-8"><BrandLogo href="/" /></div>
      </header>
      <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-6 px-5 py-10 sm:px-8 sm:py-14">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">BriefResolve API</h1>
        <p className="max-w-prose text-slate-700">Turn requests from your intake form or CRM into project briefs with source quotes and recorded decisions.</p>
        <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
          <h2 className="font-display text-xl font-bold">Make your first request</h2>
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-700">
            <li>Create a key in <Link className="font-semibold text-blue-800 underline" href="/client/integrations">My Projects → BriefResolve API</Link> using a client account.</li>
            <li>Import the Postman collection and set your deployment URL and API key. Keep the key in your backend or Postman environment.</li>
            <li>Run the bakery example to create and finalize a brief. Change <code>onlinePayment</code> to <code>no</code> and run it again to compare the two checkout outcomes.</li>
            <li>Run Replay creation to confirm that the same intake key returns the saved brief ID.</li>
          </ol>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-blue-800">
            <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="/briefresolve.openapi.json" download>Download OpenAPI spec</a>
            <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="/briefresolve.postman_collection.json" download>Download Postman collection</a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
