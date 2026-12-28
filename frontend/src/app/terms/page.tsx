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
];

export default function TermsPage() {
  return <LegalPageLayout title="Terms & Conditions" description="What to expect when you use BriefResolve and what we ask of you." lastUpdated="28 December 2026" activeDoc="terms" sections={sections} />;
}
