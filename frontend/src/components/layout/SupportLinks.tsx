import Link from 'next/link';

const issuesUrl = 'https://github.com/aadhish-saini/brief-resolve/issues';

export function SupportLinks() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <h2 className="text-lg font-bold text-[#172b4d]">Report a product issue</h2>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-slate-700">
        Share the page, the steps that led to the problem and what you expected to happen.
        GitHub issues are public. Keep private project information, account details and keys out of the report.
      </p>
      <a className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-blue-800 underline-offset-4 hover:underline" href={issuesUrl}>
        Open the GitHub issue tracker
      </a>
      <p className="mt-1 text-sm text-slate-700">For account data controls, see the <Link className="font-semibold text-blue-800 underline" href="/privacy#control">Privacy Policy</Link>.</p>
    </section>
  );
}
