'use client';

import React from 'react';

interface AnimatedLogoProps {
  className?: string;
}

export function AnimatedLogo({ className = 'w-9 h-9' }: AnimatedLogoProps) {
  return (
    <img
      src="/icons/brief_resolve_logo.png"
      alt="BriefResolve logo"
      className={`${className} object-contain shrink-0 select-none`}
    />
  );
}
