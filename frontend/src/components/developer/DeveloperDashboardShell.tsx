'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderKanban,
  HelpCircle,
  Home,
  Inbox,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  DeveloperWorkspaceProvider,
  useDeveloperWorkspace,
} from '@/hooks/useDeveloperWorkspace';
import { DeleteAccountModal } from '@/components/auth/DeleteAccountModal';
import { NotificationToastStack } from '@/components/notifications/NotificationToastStack';
import { signOutUser } from '@/lib/supabase/auth-service';
import '@/styles/developers-page.css';

function DeveloperShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    profile,
    requests,
    conversations,
    notifications,
    toasts,
    dismissToast,
    searchQuery,
    setSearchQuery,
    markAllNotificationsRead,
    markNotificationRead,
  } = useDeveloperWorkspace();

  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadNotifs = notifications.filter((n) => n.unread).length;
  const unreadMessages = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const pendingRequests = requests.filter((r) => r.status === 'pending').length;
  const initial = (profile.fullName.trim()[0] || 'D').toUpperCase();

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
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

  const isRouteActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  // Exact 8 Developer Sidebar Sections matching Client Dashboard floating icon rail
  const sideItems = [
    {
      label: 'Home',
      href: '/developer/dashboard',
      icon: Home,
      active: isRouteActive('/developer/dashboard', true),
      badge: 0,
    },
    {
      label: 'My Projects',
      href: '/developer/projects',
      icon: FolderKanban,
      active: isRouteActive('/developer/projects'),
      badge: 0,
    },
    {
      label: 'Project Requests',
      href: '/developer/requests',
      icon: Inbox,
      active: isRouteActive('/developer/requests'),
      badge: pendingRequests,
    },
    {
      label: 'My Files',
      href: '/developer/files',
      icon: FileText,
      active: isRouteActive('/developer/files'),
      badge: 0,
    },
    {
      label: 'Messages',
      href: '/developer/messages',
      icon: MessageSquare,
      active: isRouteActive('/developer/messages'),
      badge: unreadMessages,
    },
    {
      label: 'My Profile',
      href: '/developer/profile',
      icon: User,
      active: isRouteActive('/developer/profile'),
      badge: 0,
    },
    {
      label: 'Settings',
      href: '/developer/settings',
      icon: Settings,
      active: isRouteActive('/developer/settings'),
      badge: 0,
    },
    {
      label: 'Help & Support',
      href: '/developer/help',
      icon: HelpCircle,
      active: isRouteActive('/developer/help'),
      badge: 0,
    },
  ];

  async function handleLogout() {
    await signOutUser();
    router.push('/');
    router.refresh();
  }

  return (
    <div className="dev-market-canvas">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0b2545]/35 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Floating Icon Rail Drawer */}
      <aside
        aria-label="Mobile developer navigation"
        className={`fixed left-3 top-3 bottom-3 z-50 w-[86px] dev-sidebar flex flex-col items-center py-4 justify-between lg:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-[130%]'
        }`}
      >
        <div className="flex flex-col items-center gap-2 min-h-0 overflow-y-auto dev-scroll w-full">
          <Link
            href="/developer/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="w-[46px] h-[46px] rounded-full bg-white grid place-items-center overflow-hidden shadow-xs shrink-0"
          >
            <img
              src="/icons/brief_resolve_logo.png"
              alt="BriefResolve"
              className="w-[40px] h-[40px] object-contain"
            />
          </Link>
          <hr className="w-[56px] border-white/90 my-1 shrink-0" />
          {sideItems.map(({ label, href, icon: Icon, active, badge }) => (
            <Link
              key={label}
              href={href}
              onClick={() => setMobileMenuOpen(false)}
              title={label}
              aria-label={label}
              className={`relative dev-side-btn shrink-0 ${active ? 'dev-side-btn-active' : ''}`}
            >
              <Icon className="w-[20px] h-[20px]" strokeWidth={1.8} />
              {badge > 0 && (
                <span className="absolute right-[5px] top-[5px] min-w-[16px] h-[16px] px-1 rounded-full bg-[#f0282d] text-white text-[10px] font-semibold grid place-items-center">
                  {badge > 9 ? '9+' : badge}
                </span>
              )}
            </Link>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="dev-side-btn shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </aside>

      {/* Main Viewport-Locked Layout (identical to Client Dashboard) */}
      <div className="h-full min-h-0 w-full px-2.5 sm:px-3.5 py-2.5 xl:py-[15px] flex items-stretch gap-3 xl:gap-[24px] overflow-hidden">
        <div
          className={`hidden lg:flex relative shrink-0 transition-[width,margin] duration-300 ${
            sidebarHidden ? 'w-0 -mr-3' : 'w-[86px] xl:w-[93px]'
          }`}
        >
          <aside
            aria-label="Developer icon navigation"
            className={`w-[86px] xl:w-[93px] h-full min-h-0 dev-sidebar flex flex-col items-center justify-between py-4 xl:py-[20px] overflow-hidden ${
              sidebarHidden
                ? '-translate-x-[120px] opacity-0 pointer-events-none'
                : 'translate-x-0 opacity-100'
            }`}
          >
            <div className="flex flex-col items-center gap-1.5 xl:gap-2 min-h-0 overflow-y-auto dev-scroll w-full">
              <Link
                href="/developer/dashboard"
                title="BriefResolve Developer"
                aria-label="BriefResolve Developer"
                className="w-[46px] h-[46px] xl:w-[48px] xl:h-[48px] rounded-full bg-white grid place-items-center overflow-hidden shrink-0 shadow-xs transition-transform hover:scale-105"
              >
                <img
                  src="/icons/brief_resolve_logo.png"
                  alt="BriefResolve"
                  className="w-[42px] h-[42px] object-contain"
                />
              </Link>

              <hr className="w-[56px] border-white/90 my-1 shrink-0" />

              <nav
                aria-label="Developer main navigation"
                className="flex flex-col items-center gap-1 xl:gap-1.5"
              >
                {sideItems.map(({ label, href, icon: Icon, active, badge }) => (
                  <Link
                    key={label}
                    href={href}
                    title={label}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    className={`relative dev-side-btn shrink-0 ${
                      active ? 'dev-side-btn-active' : ''
                    }`}
                  >
                    <Icon className="w-[20px] h-[20px]" strokeWidth={1.8} />
                    {badge > 0 && (
                      <span className="absolute right-[5px] top-[5px] min-w-[16px] h-[16px] px-1 rounded-full bg-[#f0282d] text-white text-[10px] font-semibold grid place-items-center">
                        {badge > 9 ? '9+' : badge}
                      </span>
                    )}
                  </Link>
                ))}
              </nav>
            </div>
          </aside>

          <button
            type="button"
            onClick={() => setSidebarHidden((h) => !h)}
            aria-label={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
            title={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
            className={`absolute top-[64px] z-30 w-[28px] h-[28px] rounded-full bg-[#f4f9ff] border border-[#dbe8f6] grid place-items-center text-[#152238] shadow-sm dev-btn ${
              sidebarHidden ? 'left-0' : '-right-[13px]'
            }`}
          >
            {sidebarHidden ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Right Column: Identical Top Navbar + Main Content */}
        <div className="flex-1 h-full min-h-0 min-w-0 flex flex-col gap-2.5 xl:gap-[14px] overflow-hidden">
          <header className="shrink-0 relative z-30 dev-box h-[58px] xl:h-[68px] px-2 sm:px-[20px] flex items-center justify-between gap-1.5 sm:gap-3">
            <div className="flex items-center gap-1.5 sm:gap-3 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="lg:hidden dev-btn w-8 h-8 sm:w-9 sm:h-9 grid place-items-center shrink-0"
              >
                <Menu className="w-5 h-5 text-[#152238]" />
              </button>

              <Link
                href="/developer/dashboard"
                className="hidden sm:inline-flex items-center gap-2.5 shrink-0"
              >
                <img
                  src="/icons/brief_resolve_logo.png"
                  alt="BriefResolve"
                  className="w-[34px] h-[34px] object-contain"
                />
                <span className="font-bold text-[15px] text-[#101828]">BriefResolve</span>
              </Link>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (pathname !== '/developer/projects' && pathname !== '/developer/files') {
                    router.push('/developer/projects');
                  }
                }}
                className="relative flex-1 max-w-[680px] sm:ml-4 xl:ml-6"
              >
                <Search
                  className="w-[18px] h-[18px] text-[#152238] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.8}
                />
                <input
                  id="dev-nav-search"
                  name="developerWorkspaceSearch"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects, requests, or files..."
                  aria-label="Search developer workspace"
                  className="w-full dev-input !h-[40px] xl:!h-[46px] !pl-10 text-[14px] xl:text-[15px]"
                />
              </form>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <Link
                href="/developer/requests"
                className="hidden sm:inline-flex dev-btn dev-blue h-[36px] px-3.5 text-[13px] font-medium items-center gap-1.5 whitespace-nowrap"
              >
                Requests
                {pendingRequests > 0 && (
                  <span className="rounded-full bg-white/20 px-1.5 text-[11px] font-semibold">
                    {pendingRequests}
                  </span>
                )}
              </Link>

              {/* Notifications Bell */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    setProfileOpen(false);
                  }}
                  aria-label={`Notifications (${unreadNotifs} unread)`}
                  title="Notifications"
                  className="relative dev-btn w-[34px] h-[34px] grid place-items-center"
                >
                  <Bell className="w-[19px] h-[19px] text-[#152238]" strokeWidth={1.8} />
                  {unreadNotifs > 0 && (
                    <span className="absolute right-[1px] top-[1px] min-w-[16px] h-[16px] px-1 rounded-full bg-[#f0282d] text-white text-[10px] font-semibold grid place-items-center leading-none">
                      {unreadNotifs > 9 ? '9+' : unreadNotifs}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="fixed left-2 right-2 top-[70px] sm:top-auto sm:left-auto sm:absolute sm:right-0 sm:mt-3 sm:w-80 dev-dropdown overflow-hidden z-50">
                    <div className="px-4 py-2.5 border-b border-[#dbe8f6] flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-[#101828]">
                        Notifications
                      </span>
                      {unreadNotifs > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[12px] font-medium text-[#1457e6] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-[#dbe8f6] max-h-[280px] overflow-y-auto dev-scroll">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-[12.5px] text-[#667085]">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <Link
                            key={n.id}
                            href={n.href}
                            onClick={() => {
                              void markNotificationRead(n.id);
                              setNotifOpen(false);
                            }}
                            className={`block px-4 py-2.5 hover:bg-[#e1eefe]/50 ${
                              n.unread ? 'bg-[#eef6fe]/65' : ''
                            }`}
                          >
                            <p className="text-[12.5px] font-semibold text-[#101828] flex items-center gap-1.5">
                              {n.unread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#f0282d] shrink-0" />
                              )}
                              <span className="truncate">{n.title}</span>
                            </p>
                            <p className="text-[12px] text-[#344054] mt-0.5 line-clamp-2">
                              {n.description}
                            </p>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/developer/settings"
                title="Settings"
                aria-label="Settings"
                className={`hidden sm:grid w-[34px] h-[34px] rounded-[8px] place-items-center text-[#152238] transition-all hover:bg-[#e1eefe] ${
                  isRouteActive('/developer/settings') ? 'bg-[#e1eefe] text-[#1457e6]' : ''
                }`}
              >
                <Settings className="w-[19px] h-[19px]" strokeWidth={1.8} />
              </Link>

              <Link
                href="/developer/help"
                title="Help & Support"
                aria-label="Help & Support"
                className={`hidden sm:grid w-[24px] h-[24px] rounded-full border-2 place-items-center text-[12px] font-bold transition-colors mx-0.5 ${
                  isRouteActive('/developer/help')
                    ? 'border-[#1457e6] bg-[#e1eefe] text-[#1457e6]'
                    : 'border-[#152238] text-[#152238] hover:bg-[#e1eefe]'
                }`}
              >
                ?
              </Link>

              {/* Profile Dropdown */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotifOpen(false);
                  }}
                  aria-label="Profile menu"
                  className="dev-btn h-[36px] pl-1 pr-2 flex items-center gap-2"
                >
                  <span className="w-[32px] h-[32px] rounded-full bg-[#7890a8] text-white text-[15px] font-medium grid place-items-center shrink-0">
                    {initial}
                  </span>
                  <span className="hidden md:inline text-[13px] font-medium text-[#101828] max-w-[120px] truncate">
                    {profile.fullName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#344054] hidden md:block" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-3 w-56 max-w-[calc(100vw-1.5rem)] dev-dropdown p-1.5 z-50">
                    <div className="px-3 py-2 border-b border-[#dbe8f6] mb-1 min-w-0">
                      <p className="text-[13px] font-semibold text-[#101828] truncate">
                        {profile.fullName}
                      </p>
                      <p className="text-[11.5px] text-[#344054] break-all">{profile.email}</p>
                      <span className="inline-block mt-1 rounded-full bg-[#e6f9ed] text-[#15803d] px-2 py-0.5 text-[10.5px] font-medium">
                        Developer
                      </span>
                    </div>
                    <Link
                      href="/developer/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#101828] hover:bg-[#e1eefe]"
                    >
                      <User className="w-4 h-4 text-[#344054]" />
                      My Profile
                    </Link>
                    <Link
                      href="/developer/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#101828] hover:bg-[#e1eefe]"
                    >
                      <Settings className="w-4 h-4 text-[#344054]" />
                      Account Settings
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#101828] hover:bg-[#e1eefe] cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-[#344054]" />
                      Logout
                    </button>
                    <div className="my-1 border-t border-[#dbe8f6]" />
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setDeleteModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#d92d20]/90 hover:text-[#b42318] hover:bg-[#fdf0f2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete Account
                    </button>
                  </div>
                )}
              </div>
              <DeleteAccountModal
                isOpen={deleteModalOpen}
                email={profile.email}
                role="developer"
                onClose={() => setDeleteModalOpen(false)}
              />
            </div>
          </header>

          <main className="flex-1 min-h-0 min-w-0 overflow-hidden">{children}</main>
        </div>
      </div>
      <NotificationToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        onRead={(id) => void markNotificationRead(id)}
      />
    </div>
  );
}

export function DeveloperDashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <DeveloperWorkspaceProvider>
      <DeveloperShellInner>{children}</DeveloperShellInner>
    </DeveloperWorkspaceProvider>
  );
}
