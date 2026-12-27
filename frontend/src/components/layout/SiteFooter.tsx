import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { teamCredits } from '@/lib/team-credits.mjs';

const groups = [
  { name: 'Product', links: [
    { href: '/#how-it-works', label: 'How it works' },
    { href: '/#roles', label: 'Client and developer workspaces' },
    { href: '/login', label: 'Sign in' },
  ] },
  { name: 'Resources', links: [
    { href: '/docs/api', label: 'API documentation' },
    { href: '/help', label: 'Help and support' },
  ] },
  { name: 'Legal', links: [
    { href: '/terms', label: 'Terms & Conditions' },
    { href: '/privacy', label: 'Privacy Policy' },
  ] },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-[#dce5ef] bg-white text-[#465873]">
      <div className="mx-auto max-w-[1120px] px-5 py-9 sm:px-8 sm:py-12">
        <div className="flex flex-col gap-7 lg:grid lg:grid-cols-[1fr_2fr] lg:gap-12">
          <div>
            <BrandLogo size="sm" />
            <p className="mt-3 max-w-[31ch] text-sm leading-relaxed">
              Turn client requests into clear briefs and share them with the developer you choose.
            </p>
          </div>
          <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 sm:gap-x-6">
            {groups.map(group => (
              <div key={group.name} className="min-w-0">
                <p className="text-sm font-bold text-[#172b4d]">{group.name}</p>
                <ul className="mt-1 list-none p-0">
                  {group.links.map(link => (
                    <li key={link.href}>
                      <Link href={link.href} className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold leading-snug hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3 border-t border-[#e4ebf4] pt-5 text-sm">
          <p><strong className="text-[#172b4d]">{teamCredits.teamName}</strong> · {teamCredits.event}</p>
          <ul aria-label="Team members" className="flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
            {teamCredits.members.map(member => (
              <li key={member.name}>{member.name}{member.role ? ` (${member.role})` : ''}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
