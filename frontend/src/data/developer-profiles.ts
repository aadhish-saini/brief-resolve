export interface TechnicalSkillGroup {
  category: string;
  skills: Array<{ name: string; level?: string }>;
}

export interface WorkHistoryEntry {
  company: string;
  role: string;
  duration: string;
  description: string;
}

export interface PortfolioProjectItem {
  id: string;
  title: string;
  category: string;
  shortDescription: string;
  overview: string;
  problemSolved: string;
  technicalImplementation: string;
  contribution: string;
  technologies: string[];
  coverImageUrl: string | null;
  screenshots: string[];
  liveUrl: string | null;
  githubUrl: string | null;
}

export interface MarketplaceDeveloper {
  id: string;
  name: string;
  initials: string;
  role: string;
  location: string;
  rating: number | null;
  reviews: number | null;
  completedProjects: number | null;
  bio: string;
  skills: string[];
  extraCount: number;
  experienceYears: number;
  hourlyMin: number | null;
  hourlyMax: number | null;
  available: boolean;
  avatarUrl: string | null;
  accentBg: string;
}

export interface FullDeveloperProfile {
  id: string;
  name: string;
  initials: string;
  headline: string;
  location: string;
  yearsExperience: number;
  completedProjects: number | null;
  rating: number | null;
  reviews: number | null;
  availability: 'Available' | 'Busy' | 'Not Available';
  avatarUrl: string | null;
  accentBg: string;
  portfolioUrl: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  aboutBio: string;
  technicalSkillGroups: TechnicalSkillGroup[];
  professionalSkills: string[];
  workHistory: WorkHistoryEntry[];
  portfolioProjects: PortfolioProjectItem[];
  workTypes: string[];
  pricingModels: string[];
  hourlyMin: number | null;
  hourlyMax: number | null;
  preferredDuration: string | null;
  preferredSize: string | null;
  preferredTechnologies: string[];
  preferredCommunication: string | null;
  timezone: string | null;
  isPreviewData: boolean;
}

export const PREVIEW_MARKETPLACE_DEVELOPERS: MarketplaceDeveloper[] = [
  {
    id: 'preview-arjun-mehta',
    name: 'Arjun Mehta',
    initials: 'AM',
    role: 'Full Stack Developer',
    location: 'Bengaluru, India',
    rating: 4.9,
    reviews: 128,
    completedProjects: 32,
    bio: 'Specializing in React, Node.js and cloud solutions. Passionate about building scalable web applications.',
    skills: ['React', 'Node.js', 'TypeScript', 'AWS', 'MongoDB'],
    extraCount: 3,
    experienceYears: 5,
    hourlyMin: 25,
    hourlyMax: 40,
    available: true,
    avatarUrl: null,
    accentBg: '#cfe0fb',
  },
  {
    id: 'preview-priya-sharma',
    name: 'Priya Sharma',
    initials: 'PS',
    role: 'UI/UX Designer',
    location: 'Mumbai, India',
    rating: 4.8,
    reviews: 96,
    completedProjects: 18,
    bio: 'Designing intuitive and engaging user experiences that drive measurable product results.',
    skills: ['Figma', 'UI Design', 'UX Research', 'Prototyping'],
    extraCount: 2,
    experienceYears: 4,
    hourlyMin: 20,
    hourlyMax: 35,
    available: true,
    avatarUrl: null,
    accentBg: '#dfd4fb',
  },
  {
    id: 'preview-rahul-verma',
    name: 'Rahul Verma',
    initials: 'RV',
    role: 'Backend Developer',
    location: 'Pune, India',
    rating: 4.9,
    reviews: 74,
    completedProjects: 21,
    bio: 'Expert in Node.js, Python and database architecture. Love solving complex backend problems.',
    skills: ['Node.js', 'Python', 'PostgreSQL', 'Docker'],
    extraCount: 2,
    experienceYears: 6,
    hourlyMin: 25,
    hourlyMax: 45,
    available: true,
    avatarUrl: null,
    accentBg: '#ccebe2',
  },
  {
    id: 'preview-sahil-khan',
    name: 'Sahil Khan',
    initials: 'SK',
    role: 'Mobile App Developer',
    location: 'Delhi, India',
    rating: 4.7,
    reviews: 88,
    completedProjects: 15,
    bio: 'Building high-performance mobile apps for iOS and Android platforms with clean architecture.',
    skills: ['Flutter', 'Dart', 'Firebase', 'REST API'],
    extraCount: 2,
    experienceYears: 4,
    hourlyMin: 22,
    hourlyMax: 38,
    available: true,
    avatarUrl: null,
    accentBg: '#fde8cc',
  },
  {
    id: 'preview-neha-iyer',
    name: 'Neha Iyer',
    initials: 'NI',
    role: 'Frontend Developer',
    location: 'Chennai, India',
    rating: 4.8,
    reviews: 112,
    completedProjects: 28,
    bio: 'Creating responsive and accessible user interfaces with modern web technologies.',
    skills: ['React', 'Next.js', 'Tailwind CSS', 'JavaScript'],
    extraCount: 2,
    experienceYears: 3,
    hourlyMin: 18,
    hourlyMax: 30,
    available: true,
    avatarUrl: null,
    accentBg: '#fbd9e5',
  },
  {
    id: 'preview-vikram-singh',
    name: 'Vikram Singh',
    initials: 'VS',
    role: 'DevOps Engineer',
    location: 'Hyderabad, India',
    rating: 4.9,
    reviews: 67,
    completedProjects: 19,
    bio: 'Automating deployments and managing cloud infrastructure reliably at production scale.',
    skills: ['AWS', 'Docker', 'Kubernetes', 'CI/CD'],
    extraCount: 2,
    experienceYears: 5,
    hourlyMin: 30,
    hourlyMax: 50,
    available: true,
    avatarUrl: null,
    accentBg: '#d6eafd',
  },
  ...Array.from({ length: 18 }, (_, idx) => {
    const baseCities = [
      'Bengaluru, India',
      'Mumbai, India',
      'Pune, India',
      'Delhi, India',
      'Chennai, India',
      'Hyderabad, India',
    ];
    const baseRoles = [
      'Full Stack Developer',
      'UI/UX Designer',
      'Backend Developer',
      'Mobile App Developer',
      'Frontend Developer',
      'DevOps Engineer',
    ];
    const baseSkills = [
      ['React', 'Node.js', 'TypeScript', 'AWS'],
      ['Figma', 'UI Design', 'UX Research', 'Prototyping'],
      ['Node.js', 'Python', 'PostgreSQL', 'Docker'],
      ['Flutter', 'Dart', 'Firebase', 'REST API'],
      ['React', 'Next.js', 'Tailwind CSS', 'JavaScript'],
      ['AWS', 'Docker', 'Kubernetes', 'CI/CD'],
    ];
    const num = idx + 7;
    const mod = idx % 6;
    return {
      id: `preview-dev-${num}`,
      name: `Sample Developer ${num}`,
      initials: `D${num}`,
      role: baseRoles[mod],
      location: baseCities[mod],
      rating: +(4.3 + (idx % 5) * 0.1).toFixed(1),
      reviews: 40 + (idx % 7) * 9,
      completedProjects: 8 + (idx % 9),
      bio: 'Development preview entry demonstrating marketplace layout, filtering, and pagination behavior.',
      skills: baseSkills[mod],
      extraCount: 2,
      experienceYears: 2 + (idx % 7),
      hourlyMin: 20 + (idx % 4) * 4,
      hourlyMax: 34 + (idx % 4) * 5,
      available: idx % 4 !== 0,
      avatarUrl: null,
      accentBg: '#cfe0fb',
    };
  }),
];

function groupSkillsHonest(skills: string[]): TechnicalSkillGroup[] {
  const buckets: Record<string, string[]> = {
    Frontend: [],
    Backend: [],
    Database: [],
    'Cloud & Tools': [],
    Design: [],
  };

  for (const skill of skills) {
    const lower = skill.toLowerCase();
    if (['react', 'next.js', 'typescript', 'javascript', 'tailwind css', 'html', 'css', 'flutter', 'dart'].includes(lower)) {
      buckets.Frontend.push(skill);
    } else if (['node.js', 'python', 'express', 'rest api', 'rest apis'].includes(lower)) {
      buckets.Backend.push(skill);
    } else if (['postgresql', 'mongodb', 'mysql', 'supabase', 'firebase'].includes(lower)) {
      buckets.Database.push(skill);
    } else if (['figma', 'ui design', 'ux research', 'prototyping'].includes(lower)) {
      buckets.Design.push(skill);
    } else {
      buckets['Cloud & Tools'].push(skill);
    }
  }

  return Object.entries(buckets)
    .filter(([, list]) => list.length > 0)
    .map(([category, list]) => ({
      category,
      skills: list.map((name) => ({ name })),
    }));
}

export function getPreviewDeveloperProfile(developerId: string): FullDeveloperProfile | null {
  const match = PREVIEW_MARKETPLACE_DEVELOPERS.find((d) => d.id === developerId);
  if (!match) return null;

  return {
    id: match.id,
    name: match.name,
    initials: match.initials,
    headline: match.role,
    location: match.location,
    yearsExperience: match.experienceYears,
    completedProjects: match.completedProjects,
    rating: match.rating,
    reviews: match.reviews,
    availability: match.available ? 'Available' : 'Busy',
    avatarUrl: match.avatarUrl,
    accentBg: match.accentBg,
    portfolioUrl: null,
    githubUrl: null,
    linkedinUrl: null,
    aboutBio: match.bio,
    technicalSkillGroups: groupSkillsHonest(match.skills),
    professionalSkills: [],
    workHistory: [],
    portfolioProjects: [],
    workTypes: ['Freelance', 'Contract'],
    pricingModels: ['Hourly'],
    hourlyMin: match.hourlyMin,
    hourlyMax: match.hourlyMax,
    preferredDuration: null,
    preferredSize: null,
    preferredTechnologies: match.skills,
    preferredCommunication: 'BriefResolve Chat',
    timezone: 'IST (UTC+5:30)',
    isPreviewData: true,
  };
}
