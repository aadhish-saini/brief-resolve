import Link from 'next/link';
import type { Metadata } from 'next';
import { LegalPageLayout, type LegalSection } from '@/components/legal/LegalPageLayout';
import { teamCredits } from '@/lib/team-credits.mjs';

export const metadata: Metadata = {
  title: 'Terms & Conditions | BriefResolve',
  description: 'Terms for using the BriefResolve client workspace, developer workspace and API.',
};

const sections: LegalSection[] = [
  {
    id: 'using-briefresolve',
    number: '1',
    title: 'Using BriefResolve',
    content: <p>BriefResolve is provided by the {teamCredits.teamName} project team. These terms apply when you use the website, a workspace or the BriefResolve API. The service helps clients prepare project briefs and collaborate with developers. Clients and developers are responsible for any separate agreement about project delivery, scope, fees or payment.</p>,
  },
  {
    id: 'accounts',
    number: '2',
    title: 'Your account and API keys',
    content: <p>Choose the account role that fits your work and keep your sign-in information and API keys private. Use only the workspaces and project records you have permission to access. Revoke a key from the integrations page if someone else may have obtained it.</p>,
  },
  {
    id: 'content',
    number: '3',
    title: 'Content you provide',
    content: <p>You keep your rights in the content you submit. By submitting it, you allow BriefResolve to process it to operate the service, including the project sharing you choose and AI analysis you request. Share only information and files you have permission to use. Keep passwords, payment details and sensitive personal information out of project requests.</p>,
  },
  {
    id: 'generated-briefs',
    number: '4',
    title: 'Generated briefs and decisions',
    content: <p>Generated requirements, questions and developer matches can be incomplete or inaccurate. Review the source, scope, exclusions and decisions before publishing a brief or agreeing to start work. The client and developer are responsible for the commitments they make.</p>,
  },
  {
    id: 'acceptable-use',
    number: '5',
    title: 'Acceptable use',
    content: <p>Do not use BriefResolve to harass others, impersonate someone, share unlawful or harmful content, submit malicious files, access another account or evade rate limits. We may restrict accounts or revoke keys to protect users and the service.</p>,
  },
  {
    id: 'availability',
    number: '6',
    title: 'Availability and changes',
    content: <p>Features and integrations can change, and the service may be interrupted. Keep a copy of any brief or decision you rely on. Any rights that applicable law gives you continue to apply.</p>,
  },
  {
    id: 'support',
    number: '7',
    title: 'Privacy and support',
    content: <p>Read the <Link href="/privacy">Privacy Policy</Link> for how we handle information. For product help and the available contact options, see <Link href="/help">Help and support</Link>.</p>,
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
<<<<<<< HEAD
  return (
    <LegalPageLayout
      title="Terms & Conditions"
      description="Please read these terms carefully before creating an account or using BriefResolve to structure project briefs and collaborate with developers."
      lastUpdated="December 27, 2026"
      activeDoc="terms"
      sections={SECTIONS}
    />
  );
=======
  return <LegalPageLayout title="Terms & Conditions" description="What to expect when you use BriefResolve and what we ask of you." lastUpdated="27 December 2026" activeDoc="terms" sections={sections} />;
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
}
