import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPageLayout, type LegalSection } from '@/components/legal/LegalPageLayout';

export const metadata: Metadata = {
  title: 'Privacy Policy — BriefResolve',
  description:
    'Learn how BriefResolve collects, stores, processes, and shares account, project, messaging, and AI clarification data.',
};

const SECTIONS: LegalSection[] = [
  {
    id: 'introduction',
    number: '1',
    title: 'Introduction',
    content: (
      <p>
        This Privacy Policy explains how BriefResolve (operated by{' '}
        <strong>[Company Legal Name]</strong>) collects, uses, stores, and shares information when
        you use our website and workspaces. By using BriefResolve, you acknowledge the practices
        described below.
      </p>
    ),
  },
  {
    id: 'information-collected',
    number: '2',
    title: 'Information We Collect',
    content: (
      <p>
        We collect only the information needed to authenticate your account, display developer
        profiles, manage projects and invitations, deliver messages and notifications, and run the
        brief clarification workflow. Depending on how you use BriefResolve, this includes account
        data, profile and portfolio details, project and message content, uploaded file metadata,
        and essential technical data such as cookies and rate-limiting identifiers (like IP address
        or user ID).
      </p>
    ),
  },
  {
    id: 'account-auth',
    number: '3',
    title: 'Account and Authentication Information',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          When you register with email and password, Supabase Auth stores your email address,
          encrypted password hash (managed by Supabase Auth), full name, and assigned role (
          <code>client</code> or <code>developer</code>).
        </li>
        <li>
          If you sign in with Google OAuth (or another enabled OAuth provider), we receive basic
          profile details provided by that provider such as your name, email address, and profile
          picture URL.
        </li>
        <li>
          Where hCaptcha is enabled, CAPTCHA verification tokens are processed to help prevent
          automated abuse.
        </li>
      </ul>
    ),
  },
  {
    id: 'profile-portfolio',
    number: '4',
    title: 'Profile and Portfolio Information',
    content: (
      <p>
        Users may provide optional profile fields such as a bio, professional headline, location,
        and avatar URL. Developers who publish profiles to the marketplace may also store years of
        experience, availability, work types, pricing models/rates, preferred technologies,
        timezone, social links (GitHub, LinkedIn, portfolio URL), technical and professional
        skills, work history, education, certifications, and portfolio project entries (including
        descriptions, screenshots, and links).
      </p>
    ),
  },
  {
    id: 'project-messaging',
    number: '5',
    title: 'Project and Messaging Data',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Projects &amp; Briefs:</strong> Project titles, descriptions, categories,
          budgets, target dates, pasted client messages, reference links, clarification questions
          and Yes/No answers, generated project reports/packets, version history, deliverables,
          change requests, and activity logs.
        </li>
        <li>
          <strong>Invitations:</strong> Pending, accepted, declined, or cancelled project
          invitations and optional invitation messages.
        </li>
        <li>
          <strong>Messages &amp; Receipts:</strong> Private chat message bodies, optional
          attachment metadata, sender IDs, and timestamp receipts (<code>sent_at</code>,{' '}
          <code>delivered_at</code>, <code>read_at</code>) used to show delivery and read status.
        </li>
        <li>
          <strong>Uploaded Files:</strong> File metadata (name, MIME type, size, storage path) and
          file contents uploaded to the private Supabase Storage bucket{' '}
          <code>briefresolve-files</code>.
        </li>
        <li>
          <strong>Notifications:</strong> In-app notification records (type, title, description,
          link, and read timestamp).
        </li>
      </ul>
    ),
  },
  {
    id: 'ai-processing',
    number: '6',
    title: 'AI Processing and Gemini API',
    content: (
      <>
        <p>
          When you select <strong>AI analysis</strong> to clarify a project request, the text you
          submit is sent from BriefResolve’s server to the configured AI provider — by default, the{' '}
          <strong>Google Gemini API</strong> (an alternative provider such as Groq may be used only
          if explicitly configured in server environment variables).
        </p>
        <p>
          Please do not include passwords, API keys, payment card numbers, government IDs, or
          sensitive personal data inside project requests submitted for AI analysis. If you prefer
          not to send a request to an external AI API, choose the{' '}
          <strong>Standard questions</strong> (rules-based) mode instead.
        </p>
      </>
    ),
  },
  {
    id: 'how-we-use',
    number: '7',
    title: 'How We Use Information',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>Authenticate users, manage sessions, and enforce role-based workspace access.</li>
        <li>Enable clients to discover active developers and send project invitations.</li>
        <li>Generate clarifying questions and structured project briefs from submitted inputs.</li>
        <li>Deliver real-time chat messages, delivery/read receipts, and notifications.</li>
        <li>Maintain audit trails for project activities and packet version updates.</li>
        <li>Protect platform APIs from spam and abuse using rate limiting and validation.</li>
      </ul>
    ),
  },
  {
    id: 'how-we-share',
    number: '8',
    title: 'How We Share Information',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>With Other Users:</strong> Active developer marketplace profiles and public
          portfolio items are visible to signed-in clients. Clients’ names and project details are
          shared with developers they message or invite. Conversations and messages are restricted
          to the conversation’s two participants.
        </li>
        <li>
          <strong>With Service Providers:</strong> We share data with infrastructure vendors needed
          to operate BriefResolve, including Supabase, Google Gemini API (for AI analysis mode),
          Google OAuth (when chosen for login), hCaptcha (when configured), and Upstash Redis (when
          configured for distributed rate limiting).
        </li>
        <li>
          <strong>Legal Requirements:</strong> We may disclose information if required by law,
          court order, or to protect the safety and rights of users or the platform.
        </li>
      </ul>
    ),
  },
  {
    id: 'third-party-services',
    number: '9',
    title: 'Supabase and Other Third-Party Services',
    content: (
      <p>
        BriefResolve relies on <strong>Supabase</strong> to host authentication, the PostgreSQL
        database (including Row Level Security policies), Realtime subscriptions, and private file
        storage. Optional AI analysis sends project request text to Google’s{' '}
        <strong>Gemini API</strong>. We do not control the independent privacy practices of these
        third-party providers; please review their privacy policies directly.
      </p>
    ),
  },
  {
    id: 'storage-security',
    number: '10',
    title: 'Data Storage and Security',
    content: (
      <>
        <p>
          We apply technical safeguards in our application and database configuration, including
          Supabase Row Level Security (RLS) policies to isolate user records, server-side role
          checks, private file storage access rules, input validation, rate limiting, HTTP security
          headers, and server-only handling of privileged API keys.
        </p>
        <p>
          However, no internet transmission or cloud storage system can be guaranteed to be 100%
          secure. Users are responsible for choosing strong passwords and safeguarding their own
          devices and credentials.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    number: '11',
    title: 'Cookies and Similar Technologies',
    content: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Authentication Cookies:</strong> Supabase SSR sets session cookies to keep you
          signed in securely and validate requests server-side.
        </li>
        <li>
          <strong>Short-Lived OAuth Cookies:</strong> HttpOnly cookies (
          <code>br_oauth_role</code>, <code>br_oauth_intent</code>) temporarily remember your
          selected account role during OAuth sign-in and are cleared on callback.
        </li>
        <li>
          <strong>Local Browser Storage:</strong> BriefResolve uses browser{' '}
          <code>localStorage</code> for client-side convenience such as saved developer bookmarks,
          notification sound preferences, and local draft workspace state when database tables are
          not yet deployed.
        </li>
      </ul>
    ),
  },
  {
    id: 'retention',
    number: '12',
    title: 'Data Retention',
    content: (
      <p>
        We retain account, profile, project, message, and notification records for as long as your
        account remains active or as needed to maintain collaboration history for other
        participants. We do not currently enforce an automated deletion schedule for inactive
        accounts. You may request deletion or use the in-app account deletion option described
        below.
      </p>
    ),
  },
  {
    id: 'user-rights',
    number: '13',
    title: 'User Rights and Data Deletion',
    content: (
      <>
        <p>
          Depending on your jurisdiction, you may have rights to access, correct, export, or
          delete your personal information. You can update profile details directly in your
          dashboard settings, export project briefs from the project workspace, and delete your
          account using the <strong>Delete Account</strong> option in your profile menu.
        </p>
        <p>
          When an account is deleted, the user’s profile record is removed. To avoid breaking
          another participant’s active or historical collaboration, shared projects, invitations,
          conversations, and messages may remain stored with anonymized (nullified) user
          references. For additional privacy requests, contact us at{' '}
          <strong>[Contact Email]</strong>.
        </p>
      </>
    ),
  },
  {
    id: 'childrens-privacy',
    number: '14',
    title: 'Children’s Privacy',
    content: (
      <p>
        BriefResolve is intended for general business and professional collaboration and is not
        directed to children under 13 (or the minimum digital consent age in your jurisdiction). We
        do not knowingly collect personal information from children. If you believe a child has
        provided data to BriefResolve, contact <strong>[Contact Email]</strong> so we can review
        and remove it.
      </p>
    ),
  },
  {
    id: 'changes',
    number: '15',
    title: 'Changes to This Privacy Policy',
    content: (
      <p>
        We may revise this Privacy Policy as BriefResolve’s features, data flows, or third-party
        integrations evolve. Any updates will be published on this page with an updated
        &ldquo;Last Updated&rdquo; date.
      </p>
    ),
  },
  {
    id: 'contact',
    number: '16',
    title: 'Contact Information',
    content: (
      <div className="rounded-[12px] border border-[#dce5ef] bg-[#f8fbff] p-4 space-y-1 text-[#172b4d]">
        <p>
          <strong>Data Controller / Operator:</strong> [Company Legal Name]
        </p>
        <p>
          <strong>Privacy Contact Email:</strong> [Contact Email]
        </p>
        <p>
          <strong>Address:</strong> [Registered Address]
        </p>
        <p>
          Related document:{' '}
          <Link href="/terms" className="text-[#2563eb] hover:text-[#1d4ed8] hover:underline">
            Terms &amp; Conditions
          </Link>
        </p>
      </div>
    ),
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
  return (
    <LegalPageLayout
      title="Privacy Policy"
      description="This policy describes what information BriefResolve actually collects, stores, and shares across authentication, projects, real-time messaging, and optional AI brief clarification."
      lastUpdated="December 27, 2026"
      activeDoc="privacy"
      sections={SECTIONS}
    />
  );
}
