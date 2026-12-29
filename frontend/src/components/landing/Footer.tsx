'use client';

import React from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useReveal } from './useReveal';
import { useAuthModal } from '@/components/auth/AuthModalContext';

export function Footer() {
  const { openAuthModal } = useAuthModal();
  const { ref, inView } = useReveal<HTMLElement>({ threshold: 0.12 });
  const year = new Date().getFullYear();

  return (
    <footer ref={ref} className={`w-full px-4 sm:px-6 pb-4 bg-[#f3f5f8] ${inView ? 'br-in' : ''}`}>
      <div className="w-full rounded-[28px] bg-white border border-[#e5eaf1] pt-14 sm:pt-16 px-6 sm:px-12 overflow-hidden">
        <div className="max-w-[1220px] mx-auto grid grid-cols-2 sm:grid-cols-4 gap-10 text-[14px]">
          {/* Brand Column */}
          <div className="col-span-2 sm:col-span-1">
            <BrandLogo href="#hero" />
            <p className="mt-3 max-w-[230px] text-[13.5px] leading-relaxed text-[#64748b]">
              From messy messages to clear project briefs.
            </p>
            <p className="mt-4 text-[12px] text-[#94a3b8]">© {year} BriefResolve</p>
          </div>

          {/* Product */}
          <div>
            <p className="font-semibold text-[#172b4d] mb-3">Product</p>
            <ul className="space-y-2 text-[#64748b]">
              <li>
                <a href="#product" className="hover:text-[#2563eb] transition-colors">
                  Product Overview
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#2563eb] transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#2563eb] transition-colors">
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div>
            <p className="font-semibold text-[#172b4d] mb-3">Resources</p>
            <ul className="space-y-2 text-[#64748b]">
              <li>
                <Link href="/dashboard" className="hover:text-[#2563eb] transition-colors">
                  Documentation
                </Link>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#2563eb] transition-colors">
                  Help
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/aadhish-saini/brief-resolve/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#2563eb] transition-colors"
                >
                  Contact
                </a>
              </li>
            </ul>
          </div>

          {/* Account */}
          <div>
            <p className="font-semibold text-[#172b4d] mb-3">Account</p>
            <ul className="space-y-2 text-[#64748b]">
              <li>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="hover:text-[#2563eb] transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="hover:text-[#2563eb] transition-colors cursor-pointer"
                >
                  Get Started
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Oversized Animated Footer Wordmark (CoreShift .word effect) */}
        <div
          aria-hidden="true"
          className="br-footer-wordmark mt-12 sm:mt-16 text-center text-[#2563eb] text-[clamp(44px,14.2vw,220px)] whitespace-nowrap select-none pb-2"
        >
          BriefResolve
        </div>
      </div>
    </footer>
  );
}
