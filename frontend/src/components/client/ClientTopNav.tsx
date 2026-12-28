'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  FileText,
  FolderKanban,
  HelpCircle,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { signOutUser } from '@/lib/supabase/auth-service';

interface ClientTopNavProps {
  onOpenMobileMenu: () => void;
}

export function ClientTopNav({ onOpenMobileMenu }: ClientTopNavProps) {
  const router = useRouter();
  const {
    user,
    projects,
    developers,
    notifications,
    openCreateModal,
    markAllNotificationsRead,
    markNotificationRead,
  } = useClientWorkspace();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { projects: [], packets: [], developers: [] };
    return {
      projects: projects.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.status.toLowerCase().includes(q)
      ),
      packets: projects
        .filter(
          (p) =>
            p.packet.packetCode.toLowerCase().includes(q) ||
            p.packet.projectName.toLowerCase().includes(q)
        )
        .map((p) => p.packet),
      developers: developers.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.skills.some((s) => s.toLowerCase().includes(q)) ||
          d.technologies.some((t) => t.toLowerCase().includes(q))
      ),
    };
  }, [query, projects, developers]);

  const hasResults =
    searchResults.projects.length > 0 ||
    searchResults.packets.length > 0 ||
    searchResults.developers.length > 0;

  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function handleLogout() {
    await signOutUser();
    router.push('/');
    router.refresh();
  }

  return (
    <header className="w-full h-[54px] br-dash-topbar px-3 sm:px-[24px] flex items-center justify-between gap-3 relative z-30">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden w-9 h-9 rounded-[10px] grid place-items-center text-[#26333d] hover:bg-[#0a73ff]/10 shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" strokeWidth={1.8} />
        </button>

        {/* Search field matching exact #dbeefb top bar */}
        <div ref={searchRef} className="relative flex-1 max-w-[520px]">
          <Search
            className="w-[22px] h-[22px] text-[#26333d] absolute left-0.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.7}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchFocused(true);
            }}
            placeholder="Search projects, packets, developers..."
            aria-label="Search"
            className="w-full h-[38px] pl-9 pr-2 bg-transparent border-0 text-[15.5px] text-[#171d22] placeholder:text-[#4b5a66] focus:outline-none"
          />

          {searchFocused && query.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-3 br-dash-dropdown p-2 z-50 max-h-[340px] overflow-y-auto br-dash-scroll">
              {!hasResults ? (
                <p className="px-3 py-4 text-[13.5px] text-[#4b5a66] text-center">
                  No matches for &ldquo;{query}&rdquo;
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {searchResults.projects.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] uppercase tracking-[0.06em] text-[#7b8a96]">
                        Projects
                      </p>
                      {searchResults.projects.map((p) => (
                        <Link
                          key={p.id}
                          href={`/client/projects/${p.id}`}
                          onClick={() => {
                            setSearchFocused(false);
                            setQuery('');
                          }}
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] hover:bg-[#0a73ff]/8 text-[13.5px] text-[#171d22]"
                        >
                          <FolderKanban className="w-4 h-4 text-[#0a73ff] shrink-0" />
                          <span className="truncate font-medium">{p.name}</span>
                          <span className="ml-auto text-[12px] text-[#7b8a96] shrink-0">
                            {p.status}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchResults.packets.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] uppercase tracking-[0.06em] text-[#7b8a96]">
                        Project Packets
                      </p>
                      {searchResults.packets.map((pkt) => (
                        <Link
                          key={pkt.id}
                          href={`/client/projects/${pkt.projectId}?tab=packet`}
                          onClick={() => {
                            setSearchFocused(false);
                            setQuery('');
                          }}
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] hover:bg-[#0a73ff]/8 text-[13.5px] text-[#171d22]"
                        >
                          <FileText className="w-4 h-4 text-[#2fbf55] shrink-0" />
                          <span className="truncate font-medium">{pkt.packetCode}</span>
                          <span className="ml-auto text-[12px] text-[#7b8a96] truncate">
                            {pkt.projectName}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchResults.developers.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] uppercase tracking-[0.06em] text-[#7b8a96]">
                        Developers
                      </p>
                      {searchResults.developers.map((dev) => (
                        <Link
                          key={dev.id}
                          href="/client/developers"
                          onClick={() => {
                            setSearchFocused(false);
                            setQuery('');
                          }}
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] hover:bg-[#0a73ff]/8 text-[13.5px] text-[#171d22]"
                        >
                          <Users className="w-4 h-4 text-[#4b5a66] shrink-0" />
                          <span className="truncate font-medium">{dev.name}</span>
                          <span className="ml-auto text-[12px] text-[#7b8a96] shrink-0">
                            {dev.availability}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Right Utilities inside exact 54px bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={openCreateModal}
          className="h-[34px] px-3 sm:px-3.5 br-dash-primary-btn text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          <span className="hidden sm:inline">Create Project</span>
          <span className="sm:hidden">New</span>
        </button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((o) => !o);
              setProfileOpen(false);
            }}
            aria-label={`Notifications (${unreadCount} unread)`}
            className="relative w-[34px] h-[34px] rounded-[9px] grid place-items-center text-[#26333d] hover:bg-[#0a73ff]/10 transition-colors cursor-pointer"
          >
            <Bell className="w-[18px] h-[18px]" strokeWidth={1.7} />
            {unreadCount > 0 && (
              <span className="absolute top-[6px] right-[7px] w-2 h-2 rounded-full bg-[#f5332f] ring-2 ring-[#dbeefb]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] br-dash-dropdown overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-[#c3dceb] flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#171d22]">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[12px] font-medium text-[#0a73ff] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="divide-y divide-[#c3dceb] max-h-[300px] overflow-y-auto br-dash-scroll">
                {notifications.length === 0 ? (
                  <p className="p-4 text-[13px] text-[#7b8a96] text-center">No notifications.</p>
                ) : (
                  notifications.map((n) => (
                    <Link
                      key={n.id}
                      href={n.href}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                      }}
                      className="block px-4 py-3 hover:bg-[#0a73ff]/6 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-medium text-[#171d22] flex items-center gap-1.5">
                          {n.unread && (
                            <span className="w-2 h-2 rounded-full bg-[#f5332f] shrink-0" />
                          )}
                          <span>{n.title}</span>
                        </p>
                        <span className="text-[11px] text-[#7b8a96] shrink-0">{n.timestamp}</span>
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#4b5a66]">{n.description}</p>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Help */}
        <Link
          href="/client/help"
          aria-label="Help & Support"
          title="Help & Support"
          className="hidden sm:grid w-[34px] h-[34px] rounded-[9px] place-items-center text-[#26333d] hover:bg-[#0a73ff]/10 transition-colors"
        >
          <HelpCircle className="w-[18px] h-[18px]" strokeWidth={1.7} />
        </Link>

        {/* User Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((o) => !o);
              setNotifOpen(false);
            }}
            className="h-[34px] pl-1 pr-2 rounded-[10px] hover:bg-[#0a73ff]/10 flex items-center gap-2 transition-colors cursor-pointer"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="w-[28px] h-[28px] rounded-full object-cover"
              />
            ) : (
              <span className="w-[28px] h-[28px] rounded-full bg-[#0a73ff] text-white text-[11px] font-medium grid place-items-center">
                {initials}
              </span>
            )}
            <span className="hidden md:inline text-[13px] font-medium text-[#171d22] max-w-[110px] truncate">
              {user.fullName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#4b5a66] hidden md:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-3 w-56 br-dash-dropdown p-1.5 z-50">
              <div className="px-3 py-2 border-b border-[#c3dceb] mb-1">
                <p className="text-[13px] font-semibold text-[#171d22] truncate">{user.fullName}</p>
                <p className="text-[11.5px] text-[#4b5a66] truncate">{user.email}</p>
                <span className="inline-block mt-1 rounded-full bg-[#d3eafa] text-[#0a73ff] px-2 py-0.5 text-[10.5px] font-medium">
                  Client
                </span>
              </div>
              <Link
                href="/client/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#171d22] hover:bg-[#0a73ff]/8"
              >
                <User className="w-4 h-4 text-[#4b5a66]" />
                My Profile
              </Link>
              <Link
                href="/client/settings?tab=account"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#171d22] hover:bg-[#0a73ff]/8"
              >
                <Settings className="w-4 h-4 text-[#4b5a66]" />
                Account Settings
              </Link>
              <Link
                href="/client/help"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#171d22] hover:bg-[#0a73ff]/8"
              >
                <HelpCircle className="w-4 h-4 text-[#4b5a66]" />
                Help &amp; Support
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 pt-2 border-t border-[#c3dceb] w-full flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#f5332f] hover:bg-[#f5332f]/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
