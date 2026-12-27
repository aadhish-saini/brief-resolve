import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPageLayout, type LegalSection } from '@/components/legal/LegalPageLayout';

export const metadata: Metadata = {
  title: 'Terms & Conditions — BriefResolve',
  description:
    'Terms and Conditions governing use of the BriefResolve platform for clients and developers.',
};

const SECTIONS: LegalSection[] = [
  {
    id: 'acceptance',
    number: '1',
    title: 'Acceptance of Terms',
    content: (
      <p>
        By accessing, creating an account on, or using BriefResolve (operated by{' '}
        <strong>[Company Legal Name]</strong>), you agree to be bound by these Terms &amp;
        Conditions (&ldquo;Terms&rdquo;) and our{' '}
        <Link href="/privacy" className="text-[#2563eb] hover:text-[#1d4ed8] hover:underline">
          Privacy Policy
        </Link>
        . If you do not agree with these Terms, please do not use the platform.
      </p>
    ),
  },
  {
    id: 'platform-overview',
    number: '2',
    title: 'Platform Overview',
    content: (
      <>
        <p>
          BriefResolve is a web platform that helps clients convert informal or incomplete project
          messages into structured project briefs and connect with registered developers through
          dedicated workspaces.
        </p>
        <p>
          BriefResolve provides intake and clarification tools (including optional AI-assisted and
          rules-based checklists), project brief packets, developer discovery profiles, project
          invitations, real-time messaging, and file sharing metadata. BriefResolve is not an
          employment agency, law firm, escrow provider, or party to any contract entered into
          between clients and developers.
        </p>
      </>
    ),
  },
  {
    id: 'user-accounts',
    number: '3',
    title: 'User Accounts and Responsibilities',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          You must provide accurate, up-to-date information when registering and keep your login
          credentials confidential.
        </li>
        <li>
          Each account is assigned a permanent role (<strong>Client</strong> or{' '}
          <strong>Developer</strong>) used to enforce workspace separation and access controls.
        </li>
        <li>
          You are responsible for all activity carried out through your account. Notify us
          promptly at <strong>[Contact Email]</strong> if you suspect unauthorized access.
        </li>
        <li>
          You may delete your account using the account deletion controls in your workspace
          settings, subject to how shared project records are handled (see Section 12).
        </li>
      </ul>
    ),
  },
  {
    id: 'client-responsibilities',
    number: '4',
    title: 'Client Responsibilities',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          Clients are responsible for ensuring they have permission to submit any emails, chat
          logs, documents, or reference materials entered into BriefResolve.
        </li>
        <li>
          Clients should review all clarified scope decisions, assumptions, and acceptance
          criteria before sharing a brief or inviting a developer.
        </li>
        <li>
          Clients are solely responsible for evaluating developer qualifications, negotiating
          commercial terms, and confirming deadlines outside or alongside the platform.
        </li>
      </ul>
    ),
  },
  {
    id: 'developer-responsibilities',
    number: '5',
    title: 'Developer Responsibilities',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          Developers must accurately represent their skills, experience, work history,
          availability, rates, and portfolio work samples.
        </li>
        <li>
          Portfolio projects uploaded by developers must be work they are authorized to display.
        </li>
        <li>
          Developers should review incoming project invitations carefully before accepting or
          declining. Accepting an invitation marks the project active and opens collaboration.
        </li>
      </ul>
    ),
  },
  {
    id: 'project-requests',
    number: '6',
    title: 'Project Requests and Agreements',
    content: (
      <>
        <p>
          Sending a project invitation through BriefResolve does <strong>not</strong> automatically
          assign a developer or create a binding service agreement. An invitation remains pending
          until the invited developer explicitly accepts or declines it, or the client cancels it.
        </p>
        <p>
          Any actual development contract, pricing, milestone schedule, confidentiality obligation,
          warranty, or IP transfer agreement must be agreed directly between the client and the
          developer.
        </p>
      </>
    ),
  },
  {
    id: 'messaging',
    number: '7',
    title: 'Messaging and Communication',
    content: (
      <>
        <p>
          BriefResolve provides private real-time chat between clients and developers who share a
          conversation, along with delivery and read receipt indicators.
        </p>
        <p>
          You agree to communicate respectfully and not send unlawful, harassing, deceptive, or
          malicious content, spam, or executable files through messaging or file uploads.
        </p>
      </>
    ),
  },
  {
    id: 'ai-content',
    number: '8',
    title: 'AI-Generated Content and Accuracy',
    content: (
      <>
        <p>
          When you choose the AI analysis option, BriefResolve processes your project request
          using third-party large language model services (configured by default to use the Google
          Gemini API) to suggest clarifying questions, structured requirements, and assumptions. A
          standard rules-based checklist option is also available.
        </p>
        <p>
          AI-generated outputs may be incomplete, inaccurate, or unsuitable for your specific
          technical, legal, or business context. You must independently review and verify every
          generated question, scope decision, and brief before relying on it or sharing it with a
          developer. BriefResolve does not guarantee the accuracy, completeness, or fitness of
          AI-generated content.
        </p>
      </>
    ),
  },
  {
    id: 'intellectual-property',
    number: '9',
    title: 'Intellectual Property Rights',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Platform IP:</strong> BriefResolve’s software, interface design, branding, logos,
          and documentation remain the property of <strong>[Company Legal Name]</strong> or its
          licensors.
        </li>
        <li>
          <strong>Your Content:</strong> You retain ownership of the project requests, notes,
          messages, files, and portfolio materials you submit. You grant BriefResolve a limited,
          non-exclusive license to host, process, and display that content as needed to operate
          the platform (including generating briefs and sharing authorized items with your selected
          collaborators).
        </li>
        <li>
          <strong>Project Deliverables:</strong> Ownership of code or deliverables created by a
          developer for a client is governed strictly by the separate agreement between those
          parties, not by BriefResolve.
        </li>
      </ul>
    ),
  },
  {
    id: 'payments',
    number: '10',
    title: 'Payments and Third-Party Services',
    content: (
      <>
        <p>
          BriefResolve does <strong>not</strong> currently process, hold, or guarantee project
          payments, invoices, or escrow funds between clients and developers. Any compensation
          arrangements occur directly between users via third-party methods of their choosing.
        </p>
        <p>
          The platform relies on third-party infrastructure services to operate (such as Supabase
          for authentication, database, Realtime, and storage; Google Gemini API for optional AI
          clarification; Google OAuth for sign-in; and hCaptcha for abuse protection where
          configured). Your use of those services may also be subject to their respective terms.
        </p>
      </>
    ),
  },
  {
    id: 'prohibited-activities',
    number: '11',
    title: 'Prohibited Activities',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>Attempting to bypass Row Level Security, role isolation, or authentication controls.</li>
        <li>Accessing or attempting to access another user’s private projects, files, or chats.</li>
        <li>Uploading malware, spoofed files, or harmful scripts.</li>
        <li>Abusing API endpoints, rate limits, or AI analysis quotas through automated scraping or attacks.</li>
        <li>Impersonating another person, company, or role.</li>
        <li>Using the platform for unlawful, fraudulent, or infringing activity.</li>
      </ul>
    ),
  },
  {
    id: 'suspension',
    number: '12',
    title: 'Account Suspension and Termination',
    content: (
      <>
        <p>
          We may suspend or terminate access to an account if we reasonably believe these Terms
          have been violated, if required by law, or to protect the security and integrity of the
          platform and its users.
        </p>
        <p>
          If you delete your account, your profile is removed while certain shared collaboration
          records (such as projects, conversations, and messages linked to another participant) may
          be retained with anonymized references (for example, nullified user identifiers) so the
          other participant’s project history is not broken.
        </p>
      </>
    ),
  },
  {
    id: 'liability',
    number: '13',
    title: 'Limitation of Liability',
    content: (
      <p>
        To the maximum extent permitted by applicable law, BriefResolve is provided &ldquo;as
        is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind, whether express or
        implied. <strong>[Company Legal Name]</strong> will not be liable for any indirect,
        incidental, special, consequential, or punitive damages, or for disputes, delays, failed
        deliverables, missed deadlines, AI inaccuracies, or financial losses arising from
        interactions or agreements between clients and developers.
      </p>
    ),
  },
  {
    id: 'changes',
    number: '14',
    title: 'Changes to These Terms',
    content: (
      <p>
        We may update these Terms from time to time to reflect changes in BriefResolve’s features,
        integrations, or legal obligations. Updated versions will be posted on this page with a
        revised &ldquo;Last Updated&rdquo; date. Continued use of the platform after changes take
        effect constitutes acceptance of the updated Terms.
      </p>
    ),
  },
  {
    id: 'contact',
    number: '15',
    title: 'Contact Information',
    content: (
      <div className="rounded-[12px] border border-[#dce5ef] bg-[#f8fbff] p-4 space-y-1 text-[#172b4d]">
        <p>
          <strong>Entity:</strong> [Company Legal Name]
        </p>
        <p>
          <strong>Email:</strong> [Contact Email]
        </p>
        <p>
          <strong>Address:</strong> [Registered Address]
        </p>
        <p>
          <strong>Governing Jurisdiction:</strong> [Governing Jurisdiction]
        </p>
      </div>
    ),
  },
  {
    id: 'api-and-kickoff',
    number: '16',
    title: 'BriefResolve API Keys, Scope Revisions, and Kickoff Review',
    content: (
      <div className="space-y-3">
        <p>
          <strong>API Keys:</strong> Integration keys issued through BriefResolve grant access to create, update, finalize, and read briefs owned by the issuing client account. Keep keys confidential and revoke any key immediately if you suspect unauthorized exposure.
        </p>
        <p>
          <strong>Scope Change Tracker &amp; Kickoff Review:</strong> Automated scope change comparisons use deterministic keyword and text-overlap heuristics to highlight potential changes; clients and developers remain responsible for reviewing every excerpt, reopened question, and kickoff blocker decision before starting work.
        </p>
      </div>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms & Conditions"
      description="Please read these terms carefully before creating an account or using BriefResolve to structure project briefs and collaborate with developers."
      lastUpdated="December 27, 2026"
      activeDoc="terms"
      sections={SECTIONS}
    />
  );
}
