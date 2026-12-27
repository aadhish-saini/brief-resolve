import Link from 'next/link';
import { SupportLinks } from '@/components/layout/SupportLinks';

export default function DeveloperHelpPage() {
  return (
<<<<<<< HEAD
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-4 overflow-hidden">
      <div className="shrink-0 w-full max-w-[1120px] mx-auto px-0.5">
        <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
          Help &amp; Support
        </h1>
        <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
          Guides, frequently asked questions, and support for your developer workspace.
        </p>
      </div>

      <div className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden dev-scroll pr-0.5 sm:pr-1">
        <div className="w-full max-w-[1120px] mx-auto space-y-4 pb-5">
          {/* Quick Guides */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[
              {
                icon: Inbox,
                title: 'Reviewing Invitations',
                text: 'Inspect required skills, budget, and timeline before clicking Accept Request.',
              },
              {
                icon: FileText,
                title: 'Deliverables & Files',
                text: 'Track client assets in My Files and submit milestone updates inside each workspace.',
              },
              {
                icon: MessageSquare,
                title: 'Client Communication',
                text: 'Keep project discussions organized in Messages using project-specific threads.',
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="dev-box p-4 sm:p-5 flex flex-col gap-2">
                <span className="w-9 h-9 rounded-[10px] bg-[#e1eefe] text-[#2f6bff] grid place-items-center">
                  <Icon className="w-4 h-4" />
                </span>
                <h2 className="text-[15px] font-bold text-[#101828]">{title}</h2>
                <p className="text-[13px] leading-relaxed text-[#475467]">{text}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* FAQ Accordion */}
            <section className="lg:col-span-7 dev-box p-4 sm:p-5">
              <div className="flex items-center gap-2 pb-3 mb-2 border-b border-[#dbe8f6]">
                <BookOpen className="w-4 h-4 text-[#2f6bff]" />
                <h2 className="text-[16px] font-bold text-[#101828]">
                  Frequently Asked Questions
                </h2>
              </div>

              <div className="divide-y divide-[#dbe8f6]">
                {FAQS.map((item, idx) => {
                  const isOpen = openIdx === idx;
                  return (
                    <div key={item.q} className="py-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenIdx(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between gap-3 text-left text-[13.5px] font-semibold text-[#101828] cursor-pointer py-1"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#667085] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-1.5 text-[13px] leading-relaxed text-[#475467] pr-6">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Support Form */}
            <section className="lg:col-span-5 dev-box p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#dbe8f6]">
                <HelpCircle className="w-4 h-4 text-[#2f6bff]" />
                <h2 className="text-[16px] font-bold text-[#101828]">Contact Support</h2>
              </div>

              {submitted ? (
                <div className="rounded-[12px] border border-[#22C55E]/40 bg-[#e6f9ed] p-4 text-[13px] text-[#15803d] space-y-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                    Preview inquiry recorded
                  </div>
                  <p>
                    Support backend ticketing is not connected yet, so this form records locally in
                    preview mode.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="dev-btn dev-soft h-[32px] px-3 text-[12px] font-medium mt-1"
                  >
                    Send Another Note
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3 text-[13px]">
                  <div>
                    <label
                      htmlFor="dev-support-subject"
                      className="block font-medium text-[#101828] mb-1"
                    >
                      Subject
                    </label>
                    <input
                      id="dev-support-subject"
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Question about project briefs"
                      className="w-full dev-input !h-[38px]"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="dev-support-msg"
                      className="block font-medium text-[#101828] mb-1"
                    >
                      Message
                    </label>
                    <textarea
                      id="dev-support-msg"
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Describe what you need help with..."
                      className="w-full dev-input !h-auto py-2.5 px-3 resize-y"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full dev-btn dev-blue h-[38px] text-[13px] font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    Submit Support Request
                  </button>
                </form>
              )}
            </section>
            <section className="dev-box p-4 sm:p-5">
              <h2 className="text-[15px] font-semibold text-[#101828]">Kickoff Review Before Starting Work</h2>
              <p className="mt-1.5 text-[13px] text-[#4b5a66] leading-relaxed">
                After accepting a project request, open the project and select the <strong>Kickoff Review</strong> tab. Flag any ambiguous requirement with a Yes/No question before starting development. Client resolutions are saved directly to the brief and published packet version.
              </p>
            </section>
          </div>
        </div>
=======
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
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
      </div>
    </div>
  );
}
