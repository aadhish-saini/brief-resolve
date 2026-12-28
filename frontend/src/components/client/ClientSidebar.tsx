'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { signOutUser } from '@/lib/supabase/auth-service';

const AVATAR_BG = ['#0a73ff', '#b84bd6', '#2fbf55'];

function useNavState() {
  const pathname = usePathname();
  const isRouteActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return { pathname, isRouteActive };
}

export function ClientRail({
  panelOpen,
  onTogglePanel,
}: {
  panelOpen: boolean;
  onTogglePanel: () => void;
}) {
  const { isRouteActive } = useNavState();
  const { conversations, notifications } = useClientWorkspace();
  const unreadNotifs = notifications.filter((n) => n.unread).length;
  const recentThreads = conversations.slice(0, 3);

  const railIcons = [
    {
      label: 'Home',
      href: '/client/dashboard',
      icon: LayoutGrid,
      active: isRouteActive('/client/dashboard', true),
    },
    {
      label: 'My Projects',
      href: '/client/projects',
      icon: FolderKanban,
      active: isRouteActive('/client/projects'),
    },
    {
      label: 'Project Packets',
      href: '/client/packets',
      icon: FileText,
      active: isRouteActive('/client/packets'),
    },
    {
      label: 'Notifications',
      href: '/client/settings?tab=notifications',
      icon: Bell,
      active: false,
      dot: unreadNotifs > 0,
    },
  ];

  return (
    <aside
      aria-label="Client quick rail"
      className="hidden lg:flex relative flex-col items-center w-[92px] xl:w-[102px] h-full min-h-0 shrink-0 br-dash-rail pt-[28px] xl:pt-[42px] pb-4 overflow-hidden"
    >
      <Link
        href="/client/dashboard"
        aria-label="BriefResolve Home"
        className="w-[46px] h-[46px] rounded-full overflow-hidden grid place-items-center shrink-0 transition-transform duration-200 hover:scale-105"
      >
        <img
          src="/icons/brief_resolve_logo.png"
          alt="BriefResolve"
          className="w-[46px] h-[46px] object-contain"
        />
      </Link>

      <button
        type="button"
        onClick={onTogglePanel}
        aria-label={panelOpen ? 'Hide sidebar panel' : 'Show sidebar panel'}
        title={panelOpen ? 'Hide sidebar' : 'Show sidebar'}
        className="absolute -right-[11px] top-[52px] xl:top-[66px] z-20 w-[24px] h-[24px] rounded-full bg-[#d3e8f5] hover:bg-[#bdddf1] border border-[#b4d3e7] grid place-items-center text-[#7b8a96] hover:text-[#171d22] shadow-sm transition-all cursor-pointer"
      >
        <ChevronRight
          className={`w-[14px] h-[14px] transition-transform duration-200 ${
            panelOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={1.8}
        />
      </button>

      <div className="w-full flex-1 min-h-0 overflow-y-auto br-dash-scroll flex flex-col items-center">
        <div className="br-dash-divider w-[68px] mt-[20px] mb-[14px]" />
        <span className="text-[11px] text-[#7b8a96] tracking-[0.03em] mb-[10px] shrink-0">
          MAIN
        </span>

        <div className="flex flex-col items-center gap-[4px] shrink-0">
          {railIcons.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                className={`relative w-[52px] h-[48px] xl:w-[56px] xl:h-[52px] rounded-[10px] grid place-items-center transition-all duration-200 ${
                  item.active ? 'br-dash-rail-active' : 'hover:bg-[#0a73ff]/10'
                }`}
              >
                <Icon className="w-[21px] h-[21px] text-[#26333d]" strokeWidth={1.7} />
                {item.dot && (
                  <span className="absolute top-[11px] right-[12px] w-2 h-2 rounded-full bg-[#f5332f]" />
                )}
              </Link>
            );
          })}
          <Link
            href="/client/developers"
            title="Developers"
            aria-label="Developers"
            className={`w-[52px] h-[48px] xl:w-[56px] xl:h-[52px] rounded-[10px] grid place-items-center transition-all duration-200 ${
              isRouteActive('/client/developers') ? 'br-dash-rail-active' : 'hover:bg-[#0a73ff]/10'
            }`}
          >
            <Users className="w-[21px] h-[21px] text-[#26333d]" strokeWidth={1.7} />
          </Link>
        </div>

        <div className="br-dash-divider w-[68px] mt-[20px] mb-[14px]" />
        <span className="text-[11px] text-[#7b8a96] tracking-[0.02em] mb-[14px] shrink-0">
          MESSAGES
        </span>

        <div className="flex flex-col items-center gap-[20px] pb-2 shrink-0">
          {recentThreads.map((t, idx) => {
            const initials = t.developerName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <Link
                key={t.id}
                href="/client/messages"
                title={t.developerName}
                className="w-[25px] h-[25px] rounded-full text-white text-[10px] font-semibold grid place-items-center transition-transform duration-200 hover:scale-110"
                style={{ backgroundColor: AVATAR_BG[idx % AVATAR_BG.length] }}
              >
                {initials}
              </Link>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

export function ClientSecondarySidebar({
  panelOpen,
  mobileOpen,
  onCloseMobile,
}: {
  panelOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const router = useRouter();
  const { isRouteActive } = useNavState();
  const { user, conversations } = useClientWorkspace();

  const [mainExpanded, setMainExpanded] = useState(true);
  const [recentMsgExpanded, setRecentMsgExpanded] = useState(true);

  const unreadMessages = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const recentThreads = conversations.slice(0, 3);

  const mainSubLinks = [
    {
      label: 'My Projects',
      href: '/client/projects',
      active: isRouteActive('/client/projects'),
    },
    {
      label: 'Project Packets',
      href: '/client/packets',
      active: isRouteActive('/client/packets'),
    },
    {
      label: 'Developers',
      href: '/client/developers',
      active: isRouteActive('/client/developers'),
    },
  ];

  async function handleLogout() {
    await signOutUser();
    onCloseMobile();
    router.push('/');
    router.refresh();
  }

  const content = (isMobile = false) => (
    <div className="flex flex-col h-full min-h-0 justify-between overflow-hidden">
      <div className="flex flex-col min-h-0 flex-1 overflow-y-auto br-dash-scroll px-[20px] xl:px-[24px] pt-[18px] xl:pt-[24px] pb-3">
        {/* Brand Header */}
        <div className="flex items-center justify-between min-h-[48px] mb-[14px] shrink-0">
          <Link
            href="/client/dashboard"
            onClick={onCloseMobile}
            className="inline-flex items-center gap-3 group"
          >
            <img
              src="/icons/brief_resolve_logo.png"
              alt="BriefResolve"
              className="w-[42px] h-[42px] object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
            />
            <span className="text-[19px] font-semibold tracking-[-0.025em] text-[#171d22]">
              BriefResolve
            </span>
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="w-8 h-8 rounded-[10px] grid place-items-center text-[#4b5a66] hover:bg-[#0a73ff]/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="br-dash-divider w-full mb-[24px]" />

        {/* MAIN */}
        <span className="px-[20px] mb-[12px] text-[13px] font-normal text-[#7b8a96]">
          MAIN
        </span>

        <div
          className={`flex items-center rounded-[10px] h-[63px] px-[20px] transition-colors duration-200 ${
            isRouteActive('/client/dashboard', true) || mainExpanded
              ? 'bg-[#d3eafa]'
              : 'hover:bg-[#0a73ff]/8'
          }`}
        >
          <Link
            href="/client/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-[18px] flex-1 min-w-0 text-[16px] font-medium text-[#171d22]"
          >
            <LayoutGrid className="w-[24px] h-[24px] text-[#171d22] shrink-0" strokeWidth={1.7} />
            <span className="truncate">Home</span>
          </Link>
          <button
            type="button"
            onClick={() => setMainExpanded((v) => !v)}
            aria-label={mainExpanded ? 'Collapse main links' : 'Expand main links'}
            className="w-7 h-7 rounded-[8px] grid place-items-center text-[#7b8a96] hover:text-[#171d22] hover:bg-[#0a73ff]/10 cursor-pointer"
          >
            {mainExpanded ? (
              <ChevronUp className="w-[18px] h-[18px]" strokeWidth={1.7} />
            ) : (
              <ChevronDown className="w-[18px] h-[18px]" strokeWidth={1.7} />
            )}
          </button>
        </div>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
            mainExpanded ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden relative pl-[48px] pr-[2px]">
            <svg
              className="absolute left-[26px] top-0 pointer-events-none"
              width="30"
              height="132"
              fill="none"
              stroke="#a9cbe0"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M8 0V114Q8 124 20 124M8 14Q8 24 20 24M8 64Q8 74 20 74" />
            </svg>

            <div className="flex flex-col gap-[8px] py-[6px]">
              {mainSubLinks.map((sub) => (
                <Link
                  key={sub.href}
                  href={sub.href}
                  onClick={onCloseMobile}
                  className={`h-[40px] px-[16px] rounded-[10px] flex items-center text-[14px] transition-all duration-200 ${
                    sub.active
                      ? 'bg-[#d6ecfa] text-[#171d22] font-medium'
                      : 'text-[#4b5a66] hover:bg-[#0a73ff]/8 hover:text-[#171d22]'
                  }`}
                >
                  {sub.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* COMMUNICATION */}
        <span className="px-[20px] mt-[20px] mb-[6px] text-[11.5px] font-normal tracking-[0.03em] text-[#7b8a96]">
          COMMUNICATION
        </span>
        <Link
          href="/client/messages"
          onClick={onCloseMobile}
          className={`h-[48px] px-[20px] rounded-[10px] flex items-center gap-[18px] text-[16px] br-dash-nav-btn ${
            isRouteActive('/client/messages') ? 'br-dash-nav-active' : 'text-[#4b5a66]'
          }`}
        >
          <MessageSquare className="w-[22px] h-[22px] text-[#26333d] shrink-0" strokeWidth={1.7} />
          <span className="flex-1 truncate">Messages</span>
          {unreadMessages > 0 && (
            <span className="min-w-[34px] h-[27px] px-2 rounded-[7px] bg-[#f5332f] text-white text-[14px] font-normal grid place-items-center tabular-nums">
              {unreadMessages}
            </span>
          )}
        </Link>

        {/* PREFERENCES */}
        <span className="px-[20px] mt-[18px] mb-[6px] text-[11.5px] font-normal tracking-[0.03em] text-[#7b8a96]">
          PREFERENCES
        </span>
        <Link
          href="/client/settings"
          onClick={onCloseMobile}
          className={`h-[48px] px-[20px] rounded-[10px] flex items-center gap-[18px] text-[16px] br-dash-nav-btn ${
            isRouteActive('/client/settings') ? 'br-dash-nav-active' : 'text-[#4b5a66]'
          }`}
        >
          <Settings className="w-[22px] h-[22px] text-[#26333d] shrink-0" strokeWidth={1.7} />
          <span className="truncate">Settings</span>
        </Link>

        <Link
          href="/client/help"
          onClick={onCloseMobile}
          className={`mt-1 h-[48px] px-[20px] rounded-[10px] flex items-center gap-[18px] text-[16px] br-dash-nav-btn ${
            isRouteActive('/client/help') ? 'br-dash-nav-active' : 'text-[#4b5a66]'
          }`}
        >
          <HelpCircle className="w-[22px] h-[22px] text-[#26333d] shrink-0" strokeWidth={1.7} />
          <span className="truncate">Help &amp; Support</span>
        </Link>

        <div className="br-dash-divider w-full my-[22px]" />

        {/* RECENT MESSAGES */}
        <button
          type="button"
          onClick={() => setRecentMsgExpanded((v) => !v)}
          className="px-[20px] mb-[14px] flex items-center justify-between text-[13px] tracking-[0.02em] text-[#7b8a96] hover:text-[#171d22] cursor-pointer"
        >
          <span>RECENT MESSAGES</span>
          {recentMsgExpanded ? (
            <ChevronDown className="w-[18px] h-[18px] text-[#26333d]" strokeWidth={1.7} />
          ) : (
            <ChevronRight className="w-[18px] h-[18px] text-[#26333d]" strokeWidth={1.7} />
          )}
        </button>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
            recentMsgExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden flex flex-col gap-[8px]">
            {recentThreads.length === 0 ? (
              <p className="px-[20px] text-[13px] text-[#7b8a96]">No recent messages.</p>
            ) : (
              recentThreads.map((thread, idx) => {
                const initials = thread.developerName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <Link
                    key={thread.id}
                    href="/client/messages"
                    onClick={onCloseMobile}
                    className="h-[44px] px-[20px] rounded-[10px] flex items-center gap-[14px] text-[15.5px] text-[#4b5a66] br-dash-nav-btn"
                  >
                    <span
                      className="w-[24px] h-[24px] rounded-full text-white text-[10px] font-semibold grid place-items-center shrink-0"
                      style={{ backgroundColor: AVATAR_BG[idx % AVATAR_BG.length] }}
                    >
                      {initials}
                    </span>
                    <span className="truncate flex-1">{thread.developerName}</span>
                    {thread.unreadCount > 0 && (
                      <span className="w-2 h-2 rounded-full bg-[#f5332f] shrink-0" />
                    )}
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Client Profile & Logout */}
      <div className="px-[24px] pb-5 pt-2">
        <div className="br-dash-divider w-full mb-3" />
        <div className="flex items-center justify-between gap-2 px-[10px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#0a73ff] text-white text-[11px] font-medium grid place-items-center shrink-0">
              {user.fullName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#171d22] truncate">{user.fullName}</p>
              <p className="text-[11px] text-[#7b8a96]">Client</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
            className="w-8 h-8 rounded-[8px] grid place-items-center text-[#4b5a66] hover:text-[#f5332f] hover:bg-[#f5332f]/10 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0b2940]/35 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Mobile client navigation"
        className={`fixed inset-y-3 left-3 z-50 w-[288px] max-w-[calc(100vw-24px)] rounded-[18px] shadow-[0_20px_60px_rgba(11,41,64,0.22)] transition-transform duration-250 ease-out lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-[120%]'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(184, 227, 251, 0.98) 0%, #d2ebfa 55%, #dcedf9 100%)',
        }}
      >
        {content(true)}
      </aside>

      <aside
        aria-label="Client navigation"
        className={`hidden lg:flex flex-col h-full min-h-0 shrink-0 overflow-hidden transition-[width,opacity] duration-250 ease-out ${
          panelOpen ? 'w-[268px] xl:w-[288px] opacity-100' : 'w-0 opacity-0 pointer-events-none'
        }`}
      >
        <div className="w-[268px] xl:w-[288px] h-full min-h-0 flex flex-col overflow-hidden">
          {content(false)}
        </div>
      </aside>
    </>
  );
}
