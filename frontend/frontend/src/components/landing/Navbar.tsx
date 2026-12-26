'use client';

import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { NAV_ITEMS } from '@/lib/constants/landing-data';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAuthModal } from '@/components/auth/AuthModalContext';

export function Navbar() {
  const { openAuthModal } = useAuthModal();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="fixed top-4 inset-x-0 z-50 px-4 flex justify-center pointer-events-none">
      <header
        className={`pointer-events-auto relative w-full max-w-[820px] flex items-center justify-between gap-4 bg-white rounded-[14px] pl-4 pr-2 py-2 transition-shadow duration-300 ${
          scrolled
            ? 'shadow-[0_10px_36px_rgba(23,43,77,0.12)] border border-[#e2e8f0]'
            : 'shadow-[0_4px_24px_rgba(15,23,42,0.07)] border border-[#eef2f6]'
        }`}
      >
        <BrandLogo href="#hero" size="sm" />

        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="text-[14px] font-medium text-[#475569] hover:text-[#2563eb] transition-colors whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="hidden sm:inline-flex items-center px-3 py-2 text-[14px] font-medium text-[#172b4d] hover:text-[#2563eb] transition-colors whitespace-nowrap cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="inline-flex items-center justify-center rounded-[10px] bg-[#172b4d] hover:bg-[#2563eb] px-4 py-2 text-[13.5px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(37,99,235,0.22)] whitespace-nowrap cursor-pointer"
          >
            Get Started
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] text-[#172b4d] hover:bg-[#f3f5f8] transition-colors cursor-pointer"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden absolute top-[calc(100%+10px)] inset-x-0 bg-white rounded-[16px] border border-[#e2e8f0] shadow-[0_18px_40px_rgba(23,43,77,0.14)] p-3 flex flex-col gap-1"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-[10px] text-[14px] font-medium text-[#172b4d] hover:bg-[#f3f5f8] hover:text-[#2563eb] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-1 pt-2 border-t border-[#e2e8f0] flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openAuthModal('login');
                }}
                className="block w-full text-left px-3.5 py-2.5 rounded-[10px] text-[14px] font-medium text-[#475569] hover:bg-[#f3f5f8] transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openAuthModal('signup');
                }}
                className="block w-full px-3.5 py-2.5 rounded-[10px] bg-[#172b4d] hover:bg-[#2563eb] text-[14px] font-semibold text-white text-center transition-colors cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </nav>
        )}
      </header>
    </div>
  );
}
