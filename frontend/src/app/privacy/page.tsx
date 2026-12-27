import Link from 'next/link';
import type { Metadata } from 'next';
import { LegalPageLayout, type LegalSection } from '@/components/legal/LegalPageLayout';
import { teamCredits } from '@/lib/team-credits.mjs';

export const metadata: Metadata = {
  title: 'Privacy Policy | BriefResolve',
  description: 'How BriefResolve handles account, project, and AI analysis data.',
};

const sections: LegalSection[] = [
  {
    id: 'information',
    number: '1',
    title: 'Information BriefResolve handles',
    content: <p>The {teamCredits.teamName} project team operates BriefResolve. The service handles your name, sign-in email, account role, profile information, project requests, brief answers and revisions, invitations, messages and project file information as needed for the features you use. Hosting and authentication providers may process technical information when your browser connects.</p>,
  },
  {
    id: 'sharing',
    number: '2',
    title: 'Who can see your information',
    content: <p>Profile details and portfolio entries you publish as a developer are used to help clients discover you. A developer you invite can see the brief and project information needed to review the invitation. Both project participants can see shared project messages and kickoff decisions. Only create an API key for an integration you trust, since it can create and access brief records on your behalf.</p>,
  },
  {
    id: 'ai',
    number: '3',
    title: 'AI analysis',
    content: <p>When you choose AI analysis, the server sends the request text to the configured model provider. The intended production provider is <a href="https://ai.google.dev/gemini-api/terms">Google Gemini</a>. The provider may handle data under its own terms. Standard analysis processes the request in the application without sending it to a language model. Remove sensitive client information before pasting a request.</p>,
  },
  {
    id: 'providers',
    number: '4',
    title: 'Service providers',
    content: <p><a href="https://vercel.com/legal/privacy-policy">Vercel</a> hosts the website. <a href="https://supabase.com/privacy">Supabase</a> stores workspace records and files. Depending on the deployment, <a href="https://clerk.com/legal/privacy">Clerk</a> or Supabase handles sign-in, and a chosen social login provider may share basic profile details used for your account. When enabled, human-verification services receive the data needed to check the browser challenge.</p>,
  },
  {
    id: 'browser-data',
    number: '5',
    title: 'Cookies and browser storage',
    content: <p>The app and its sign-in provider use session cookies and browser storage to keep you signed in and remember settings such as notification preferences. Clearing site data may sign you out and reset local preferences.</p>,
  },
  {
    id: 'control',
    number: '6',
    title: 'Account and data controls',
    content: <p>You can edit your profile in the workspace, revoke integration keys, and use the account deletion controls in Settings. Information already shared in a brief or conversation may be retained in shared records where appropriate. For privacy requests, use the contact options on <Link href="/help">Help and support</Link>. Keep account identifiers, credentials and project content out of public bug reports.</p>,
  },
  {
    id: 'api-keys-and-clerk',
    number: '17',
    title: 'API Keys, Scope Revisions, and Optional Clerk Sign-In',
    content: (
      <div className="space-y-3">
        <p>
          <strong>BriefResolve API Keys:</strong> When you create an integration key under{' '}
          <Link href="/client/integrations" className="text-[#2563eb] font-semibold hover:underline">
            BriefResolve API
          </Link>
          , the full token is shown only once and stored solely as a cryptographic SHA-256 hash. Revoking a key immediately prevents further API access.
        </p>
        <p>
          <strong>Scope Revisions &amp; Kickoff Decisions:</strong> Revisions to project source requests and requirement-level developer kickoff blockers are stored with the project record so both participants can review the agreed scope history.
        </p>
        <p>
          <strong>Optional Clerk Authentication:</strong> Deployments configured with Clerk use Clerk to verify sign-in sessions and primary email addresses, linked securely to your BriefResolve profile UUID in Supabase. Account deletion removes linked authentication records and workspace profile data according to the same retention policy described above.
        </p>
      </div>
    ),
  },
];

export default function PrivacyPage() {
<<<<<<< HEAD
  return (
    <LegalPageLayout
      title="Privacy Policy"
      description="This policy describes what information BriefResolve actually collects, stores, and shares across authentication, projects, real-time messaging, and optional AI brief clarification."
      lastUpdated="December 27, 2026"
      activeDoc="privacy"
      sections={SECTIONS}
    />
  );
=======
  return <LegalPageLayout title="Privacy Policy" description="What happens to your account information and project content when you use BriefResolve." lastUpdated="27 December 2026" activeDoc="privacy" sections={sections} />;
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
}
