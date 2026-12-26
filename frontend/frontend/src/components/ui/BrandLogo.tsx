import React from 'react';
import Link from 'next/link';
import { AnimatedLogo } from '@/components/ui/AnimatedLogo';

interface BrandLogoProps {
  href?: string;
  className?: string;
  invert?: boolean;
  size?: 'sm' | 'md';
}

export function BrandLogo({
  href = '/',
  className = '',
  invert = false,
  size = 'md',
}: BrandLogoProps) {
  const iconSize = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';

  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2 font-bold text-[16px] tracking-[-0.03em] whitespace-nowrap leading-none ${
        invert ? 'text-white' : 'text-ink'
      } ${className}`}
    >
      <AnimatedLogo className={iconSize} />
      <span>BriefResolve</span>
    </Link>
  );
}
