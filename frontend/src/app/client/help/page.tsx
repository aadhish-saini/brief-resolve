import Link from 'next/link';
import { SupportLinks } from '@/components/layout/SupportLinks';

export default function ClientHelpPage() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-5">
      <div className="mx-auto grid max-w-4xl gap-5">
        <h1 className="text-2xl font-bold">Client help</h1>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <h2 className="text-lg font-bold">Prepare and share a brief</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
            <li>Open <Link href="/client/projects" className="font-semibold text-blue-800 underline">My Projects</Link>, choose Create Project, and paste the original request.</li>
            <li>Answer the clarification questions, review the quoted evidence and finalize the brief.</li>
            <li>Choose a developer and send the brief. Use Scope Changes to update the brief or Kickoff Review to resolve a developer’s blocker.</li>
          </ol>
          <Link href="/docs/api" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-blue-800 underline">API documentation</Link>
        </section>
        <SupportLinks />
      </div>
    </div>
  );
}
