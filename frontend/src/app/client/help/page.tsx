import Link from 'next/link';
import { SupportLinks } from '@/components/layout/SupportLinks';

export default function ClientHelpPage() {
  return (
<<<<<<< HEAD
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-[16px] overflow-hidden">
      <div className="shrink-0">
        <span className="text-[13px] text-[#7b8a96] tracking-[0.02em]">SUPPORT</span>
        <h1 className="mt-0.5 text-[24px] leading-tight font-semibold text-[#171d22]">
          Help &amp; Support
        </h1>
        <p className="mt-1 text-[14.5px] text-[#4b5a66]">
          Guides, answers, and direct support for using BriefResolve.
        </p>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden br-dash-scroll pr-1">
      <div className="max-w-4xl flex flex-col gap-[18px] pb-2">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-[18px]">
        {[
          {
            title: 'Getting Started Guide',
            desc: 'Set up your first project and paste your raw client request.',
          },
          {
            title: 'How BriefResolve Works',
            desc: 'From Input Workspace to AI Clarification and Verified Packet.',
          },
          {
            title: 'Understanding Project Packets',
            desc: '14 structured sections with version history and traceability.',
          },
        ].map((g) => (
          <div key={g.title} className="br-dash-card br-dash-card-hover p-4">
            <HelpCircle className="w-5 h-5 text-[#0a73ff] mb-2" />
            <h2 className="text-[14.5px] font-semibold text-[#171d22]">{g.title}</h2>
            <p className="mt-1 text-[13px] text-[#4b5a66]">{g.desc}</p>
          </div>
        ))}
      </section>

      <section className="br-dash-panel overflow-hidden">
        <div className="px-5 py-4 border-b border-[#c3dceb]">
          <h2 className="text-[16px] font-semibold text-[#171d22]">Frequently Asked Questions</h2>
        </div>
        <div className="divide-y divide-[#c3dceb]">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left text-[14px] font-semibold text-[#171d22] hover:bg-[#0a73ff]/5 transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#4b5a66] transition-transform duration-200 shrink-0 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-[13.5px] leading-relaxed text-[#4b5a66]">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <form onSubmit={handleSubmit} className="br-dash-panel p-6 flex flex-col gap-4">
        <h2 className="text-[16px] font-semibold text-[#171d22]">Submit a Support Request</h2>
        {submitted && (
          <div className="rounded-[10px] border border-[#2fbf55]/50 bg-[#e6f9ed] px-4 py-2.5 text-[13px] text-[#15803d] inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2fbf55]" />
            Support request recorded in demo mode. Live ticketing will connect via backend/.
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            required
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-10 br-dash-input px-3.5 text-[13.5px]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 br-dash-input px-3 text-[13.5px]"
          >
            <option>Project Packets</option>
            <option>AI Clarification</option>
            <option>Developers &amp; Messages</option>
            <option>Account &amp; Billing</option>
          </select>
        </div>
        <textarea
          rows={4}
          required
          placeholder="Describe your question or issue..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="br-dash-input px-3.5 py-2.5 text-[13.5px]"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="h-10 px-5 br-dash-primary-btn text-[13.5px] font-medium cursor-pointer"
          >
            Submit Request
          </button>
        </div>
      </form>
      <div className="br-dash-panel p-5 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[14px] font-semibold text-[#171d22]">API, Scope Tracker &amp; Kickoff Review</h3>
          <p className="mt-1 text-[13px] text-[#4b5a66]">
            Manage integration keys under <a href="/client/integrations" className="font-medium text-[#2563eb] hover:underline">My Projects → BriefResolve API</a>, revise project scope from the <strong>Scope Tracker</strong> tab, and resolve developer blockers in <strong>Kickoff Review</strong>.
          </p>
        </div>
        <a href="/docs/api" className="h-9 px-4 br-dash-btn text-[13px] font-medium inline-flex items-center">
          API Docs
        </a>
      </div>
      </div>
=======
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
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
      </div>
    </div>
  );
}
