export interface NavItem {
  label: string;
  href: string;
}

export interface WorkflowStage {
  id: string;
  step: string;
  title: string;
  shortTitle: string;
  description: string;
  accent: string;
  bgTint: string;
  image?: string;
  badgeText: string;
}

export interface ShowcaseCard {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  tone: 'green' | 'amber' | 'blue' | 'navy' | 'teal';
  items: string[];
  quote?: string;
  statusLabel: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Product', href: '#product' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Pricing', href: '#get-started' },
];

export const EXAMPLE_CLIENT_MESSAGE =
  'We need a bakery website by 15 February. Customers should browse cakes and order through WhatsApp. Maybe add online payments too.';

export const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'paste',
    step: '01',
    title: 'Paste Client Request',
    shortTitle: 'Paste Request',
    description: 'The user submits the original client message from email, chat, or notes.',
    accent: '#2563eb',
    bgTint: '#eff6ff',
    badgeText: 'Original message preserved',
  },
  {
    id: 'extract',
    step: '02',
    title: 'Extract Requirements',
    shortTitle: 'Extract',
    description: 'AI identifies confirmed, unclear and missing information with source quotes.',
    accent: '#d97706',
    bgTint: '#fffbeb',
    image: '/icons/requirements.png',
    badgeText: 'Structured categorization',
  },
  {
    id: 'questions',
    step: '03',
    title: 'Ask Important Questions',
    shortTitle: 'Prioritize',
    description:
      'BriefResolve prioritizes the decisions that could block project planning and delivery.',
    accent: '#14b8a6',
    bgTint: '#f0fdfa',
    image: '/icons/evidence%20check.png',
    badgeText: 'Blocking decisions first',
  },
  {
    id: 'brief',
    step: '04',
    title: 'Generate Verified Brief',
    shortTitle: 'Verify Brief',
    description:
      'The project owner reviews the answers, approves the requirements and produces a structured brief.',
    accent: '#172b4d',
    bgTint: '#f1f5f9',
    image: '/icons/verified_brief.png',
    badgeText: 'Ready for execution',
  },
];

export const SHOWCASE_CARDS: ShowcaseCard[] = [
  {
    id: 'confirmed',
    tag: 'Confirmed Requirements',
    title: 'Backed by client words',
    subtitle: 'Explicitly requested scope items',
    tone: 'green',
    items: ['Browse cakes', 'Order through WhatsApp'],
    statusLabel: 'Verified from source',
  },
  {
    id: 'unclear',
    tag: 'Unclear Decisions',
    title: 'Needs quick clarification',
    subtitle: 'Ambiguous or missing details flagged',
    tone: 'amber',
    items: ['Online payment option', 'Delivery availability'],
    statusLabel: 'Pending client reply',
  },
  {
    id: 'brief',
    tag: 'Project Brief',
    title: 'Bakery Website Brief',
    subtitle: 'Target launch: 15 February',
    tone: 'blue',
    items: [
      'Confirmed requirements documented',
      'Unclear scope linked to questions',
      'Source evidence attached to every item',
    ],
    statusLabel: 'Central workspace brief',
  },
  {
    id: 'impact',
    tag: 'Project Impact',
    title: 'Estimate & timeline risks',
    subtitle: 'Before committing to dates',
    tone: 'navy',
    items: [
      'Additional payment integration',
      'Possible changes to timeline and budget',
    ],
    statusLabel: 'High impact warning',
  },
  {
    id: 'evidence',
    tag: 'Source Evidence',
    title: 'Linked directly to intake',
    subtitle: 'Zero blind assumptions',
    tone: 'teal',
    items: ['Original client message', 'Supporting source sentences'],
    quote: '“Maybe add online payments too.”',
    statusLabel: 'Quote matched',
  },
];

export const APPROVAL_STATUS_ITEMS = [
  'Requirements reviewed',
  'Decisions documented',
  'Ready for approval',
];

export const CLIENT_REPLY_MARQUEE = [
  {
    role: 'Question · High Impact',
    text: 'Do online payments belong in the 15 Feb launch?',
    badge: 'Blocking',
    tone: 'amber' as const,
  },
  {
    role: 'Client Reply Link',
    text: 'WhatsApp first — add card payments in phase 2.',
    badge: 'Answered',
    tone: 'green' as const,
  },
  {
    role: 'Question · Fulfillment',
    text: 'Is local delivery included or pickup only?',
    badge: 'Pending',
    tone: 'blue' as const,
  },
  {
    role: 'Client Reply Link',
    text: 'Pickup in-store plus 5km local delivery.',
    badge: 'Answered',
    tone: 'green' as const,
  },
];
