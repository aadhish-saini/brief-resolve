import Link from 'next/link';
import { SupportLinks } from '@/components/layout/SupportLinks';

export default function DeveloperHelpPage() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-5">
      <div className="mx-auto grid max-w-4xl gap-5">
        <h1 className="text-2xl font-bold">Developer help</h1>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <h2 className="text-lg font-bold">Review a project before kickoff</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
            <li>Add your skills and availability on your <Link href="/developer/profile" className="font-semibold text-blue-800 underline">developer profile</Link>.</li>
            <li>Review the brief under <Link href="/developer/requests" className="font-semibold text-blue-800 underline">Project Requests</Link> and accept it when you’re ready.</li>
            <li>Open the project from My Projects. Use Kickoff Review to flag a blocker against a requirement and read the client’s recorded decision.</li>
          </ol>
        </section>
        <SupportLinks />
      </div>
    </div>
  );
}
