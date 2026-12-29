'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { ClientWorkspaceProvider, useClientWorkspace } from '@/hooks/useClientWorkspace';
import { useClientRealtimeAlerts } from '@/hooks/useRealtimeAlerts';
import { NotificationToastStack } from '@/components/notifications/NotificationToastStack';
import { DeleteAccountModal } from '@/components/auth/DeleteAccountModal';
import { CreateProjectModal } from './CreateProjectModal';
import { signOutUser } from '@/lib/supabase/auth-service';
import '@/styles/developers-page.css';

function ClientShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    conversations,
    marketplaceQuery,
    setMarketplaceQuery,
    marketplaceFilters,
    updateMarketplaceFilters,
    resetMarketplaceFilters,
    setMarketplacePage,
    marketplaceSkills,
    marketplaceLocations,
    openCreateModal,
  } = useClientWorkspace();
  const {
    notifications,
    unreadNotifs,
    unreadMessages,
    toasts,
    dismissToast,
    markNotificationRead,
    markAllNotificationsRead,
  } = useClientRealtimeAlerts();

  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [onlyAvailableDraft, setOnlyAvailableDraft] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const userInitial = (user.fullName.trim()[0] || 'C').toUpperCase();

  const isMarketplaceHome = pathname === '/client/dashboard';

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

  // Exact 4 sidebar navigation items in required order:
  // 1. Developers, 2. Home, 3. My Projects, 4. Chat
  const sideItems = [
    {
      label: 'Developers',
      href: '/client/dashboard',
      icon: Users,
      active: isRouteActive('/client/dashboard', true) || isRouteActive('/client/developers'),
      badge: 0,
    },
    {
      label: 'Home',
      href: '/client/dashboard',
      icon: Home,
      active: false,
      badge: 0,
    },
    {
      label: 'My Projects',
      href: '/client/projects',
      icon: FolderKanban,
      active: isRouteActive('/client/projects'),
      badge: 0,
    },
    {
      label: 'Chat',
      href: '/client/messages',
      icon: MessageSquare,
      active: isRouteActive('/client/messages'),
      badge: unreadMessages,
    },
  ];

  function handleGlobalSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isMarketplaceHome) {
      router.push('/client/dashboard');
    }
  }

  async function handleLogout() {
    await signOutUser();
    router.push('/');
    router.refresh();
  }

  return (
    <div className="dev-market-canvas">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0b2545]/35 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Floating Icon Rail Drawer */}
      <aside
        aria-label="Mobile navigation"
        className={`fixed left-3 top-3 bottom-3 z-50 w-[86px] dev-sidebar flex flex-col items-center py-5 justify-between lg:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-[130%]'
        }`}
      >
        <div className="flex flex-col items-center gap-3">
          <Link
            href="/client/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="w-[46px] h-[46px] rounded-full bg-white grid place-items-center overflow-hidden shadow-xs"
          >
            <img
              src="/icons/brief_resolve_logo.png"
              alt="BriefResolve"
              className="w-[40px] h-[40px] object-contain"
            />
          </Link>
          <hr className="w-[56px] border-white/90" />
          {sideItems.map(({ label, href, icon: Icon, active, badge }) => (
            <Link
              key={label}
              href={href}
              onClick={() => setMobileMenuOpen(false)}
              title={label}
              aria-label={label}
              className={`relative dev-side-btn ${active ? 'dev-side-btn-active' : ''}`}
            >
              <Icon className="w-[21px] h-[21px]" strokeWidth={1.8} />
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
          className="dev-side-btn"
        >
          <X className="w-5 h-5" />
        </button>
      </aside>

      {/* Global Single-Sidebar Fixed-Viewport Layout across ALL Client routes */}
      <div className="h-full min-h-0 w-full px-2.5 sm:px-3.5 py-2.5 xl:py-[15px] flex items-stretch gap-3 xl:gap-[24px] overflow-hidden">
        {/* Single Leftmost Floating Icon-Only Sidebar (unchanged) */}
        <div
          className={`hidden lg:flex relative shrink-0 transition-[width,margin] duration-300 ${
            sidebarHidden ? 'w-0 -mr-3' : 'w-[86px] xl:w-[93px]'
          }`}
        >
          <aside
            aria-label="Client icon navigation"
            className={`w-[86px] xl:w-[93px] h-full min-h-0 dev-sidebar flex flex-col items-center justify-between py-4 xl:py-[24px] overflow-hidden ${
              sidebarHidden
                ? '-translate-x-[120px] opacity-0 pointer-events-none'
                : 'translate-x-0 opacity-100'
            }`}
          >
            <div className="flex flex-col items-center gap-2 xl:gap-3 min-h-0 overflow-y-auto dev-scroll w-full">
              <Link
                href="/client/dashboard"
                title="BriefResolve"
                aria-label="BriefResolve"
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
                aria-label="Main navigation"
                className="flex flex-col items-center gap-1.5 xl:gap-2.5"
              >
                {sideItems.map(({ label, href, icon: Icon, active, badge }) => (
                  <Link
                    key={label}
                    href={href}
                    title={label}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    className={`relative dev-side-btn ${active ? 'dev-side-btn-active' : ''}`}
                  >
                    <Icon className="w-[21px] h-[21px]" strokeWidth={1.8} />
                    {badge > 0 && (
                      <span className="absolute right-[5px] top-[5px] min-w-[16px] h-[16px] px-1 rounded-full bg-[#f0282d] text-white text-[10px] font-semibold grid place-items-center">
                        {badge > 9 ? '9+' : badge}
                      </span>
                    )}
                  </Link>
                ))}
              </nav>

              {/* Quick Developer Chat Shortcuts */}
              {conversations.length > 0 && (
                <>
                  <hr className="w-[56px] border-white/90 my-2 shrink-0" />
                  <div className="flex flex-col items-center gap-3 shrink-0">
                    {conversations.slice(0, 2).map((c, idx) => (
                      <Link
                        key={c.id}
                        href="/client/messages"
                        title={`Open chat with ${c.developerName}`}
                        aria-label={`Open chat with ${c.developerName}`}
                        className="w-[28px] h-[28px] rounded-full text-white text-[11px] font-bold grid place-items-center transition-transform hover:scale-110"
                        style={{ backgroundColor: idx === 0 ? '#1d63ed' : '#a445dc' }}
                      >
                        {c.developerInitials}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="h-2 shrink-0" />
          </aside>

          {/* Collapse / Expand Circle Button */}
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

        {/* Full-Width Right Area (Unified Navbar + Filters Container + Main Content) */}
        <div className="flex-1 h-full min-h-0 min-w-0 flex flex-col gap-2.5 xl:gap-[14px] overflow-hidden">
          <header className="shrink-0 relative z-30 dev-box px-2 sm:px-[20px] flex flex-col">
            {/* Row 1: BriefResolve Logo, Single Global Search Bar, Create Project, Notifications, Settings, Help, Profile */}
            <div className="h-[58px] xl:h-[68px] flex items-center justify-between gap-1.5 sm:gap-3">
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
                  href="/client/dashboard"
                  className="hidden sm:inline-flex items-center gap-2.5 shrink-0"
                >
                  <img
                    src="/icons/brief_resolve_logo.png"
                    alt="BriefResolve"
                    className="w-[34px] h-[34px] object-contain"
                  />
                  <span className="font-bold text-[15px] text-[#101828]">BriefResolve</span>
                </Link>

                {/* Single Global Synchronized Developer Search */}
                <form
                  onSubmit={handleGlobalSearchSubmit}
                  className="relative flex-1 max-w-[680px] sm:ml-4 xl:ml-6"
                >
                  <Search
                    className="w-[18px] h-[18px] text-[#152238] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.8}
                  />
                  <input
                    id="client-nav-search"
                    name="developerSearch"
                    type="search"
                    value={marketplaceQuery}
                    onChange={(e) => {
                      setMarketplaceQuery(e.target.value);
                      setMarketplacePage(1);
                    }}
                    placeholder="Search developers by name, skill, role, or city..."
                    aria-label="Search developers"
                    className="w-full dev-input !h-[40px] xl:!h-[46px] !pl-10 text-[14px] xl:text-[15px]"
                  />
                  {marketplaceQuery.trim() && !isMarketplaceHome && (
                    <button
                      type="submit"
                      className="hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 h-7 px-2.5 rounded-[6px] dev-soft text-[11.5px] font-medium items-center cursor-pointer"
                    >
                      Find Developers ↵
                    </button>
                  )}
                </form>
              </div>

              <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="dev-btn dev-blue h-[34px] sm:h-[36px] px-2.5 sm:px-4 text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap"
                >
                  ＋ <span className="hidden sm:inline">Create Project</span>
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

                {/* Settings */}
                <Link
                  href="/client/settings"
                  title="Settings"
                  aria-label="Settings"
                  className={`hidden sm:grid w-[34px] h-[34px] rounded-[8px] place-items-center text-[#152238] transition-all hover:bg-[#e1eefe] ${
                    isRouteActive('/client/settings') ? 'bg-[#e1eefe] text-[#1457e6]' : ''
                  }`}
                >
                  <Settings className="w-[19px] h-[19px]" strokeWidth={1.8} />
                </Link>

                {/* Help & Support */}
                <Link
                  href="/client/help"
                  title="Help & Support"
                  aria-label="Help & Support"
                  className={`hidden sm:grid w-[24px] h-[24px] rounded-full border-2 place-items-center text-[12px] font-bold transition-colors mx-0.5 ${
                    isRouteActive('/client/help')
                      ? 'border-[#1457e6] bg-[#e1eefe] text-[#1457e6]'
                      : 'border-[#152238] text-[#152238] hover:bg-[#e1eefe]'
                  }`}
                >
                  ?
                </Link>

                {/* Profile & Dropdown */}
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
                      {userInitial}
                    </span>
                    <span className="hidden md:inline text-[13px] font-medium text-[#101828] max-w-[120px] truncate">
                      {user.fullName}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#344054] hidden md:block" />
                  </button>
                  {profileOpen && (
                    <div className="absolute right-0 mt-3 w-56 max-w-[calc(100vw-1.5rem)] dev-dropdown p-1.5 z-50">
                      <div className="px-3 py-2 border-b border-[#dbe8f6] mb-1 min-w-0">
                        <p className="text-[13px] font-semibold text-[#101828] truncate">
                          {user.fullName}
                        </p>
                        <p className="text-[11.5px] text-[#344054] break-all">{user.email}</p>
                        <span className="inline-block mt-1 rounded-full bg-[#e1eefe] text-[#1457e6] px-2 py-0.5 text-[10.5px] font-medium">
                          Client
                        </span>
                      </div>
                      <Link
                        href="/client/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-[13px] text-[#101828] hover:bg-[#e1eefe]"
                      >
                        <User className="w-4 h-4 text-[#344054]" />
                        My Profile
                      </Link>
                      <Link
                        href="/client/settings?tab=account"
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
                  email={user.email}
                  role="client"
                  onClose={() => setDeleteModalOpen(false)}
                />
              </div>
            </div>

            {/* Row 2 (inside SAME navbar container, on Developer Marketplace homepage): All Developer Filters */}
            {isMarketplaceHome && (
              <div className="border-t border-[#dbe8f6] py-2.5 xl:py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto_0.85fr_auto] gap-2 xl:gap-3 items-end">
                <div className="min-w-0">
                  <label htmlFor="filter-skills" className="block text-[11.5px] xl:text-[12.5px] text-[#344054] mb-1">
                    Skills
                  </label>
                  <select
                    id="filter-skills"
                    name="skill"
                    value={marketplaceFilters.skill}
                    onChange={(e) => updateMarketplaceFilters({ skill: e.target.value })}
                    className="w-full dev-select !h-[34px] xl:!h-[36px]"
                  >
                    <option value="">All Skills</option>
                    {marketplaceSkills.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="filter-experience" className="block text-[11.5px] xl:text-[12.5px] text-[#344054] mb-1">
                    Experience
                  </label>
                  <select
                    id="filter-experience"
                    name="experience"
                    value={marketplaceFilters.experience}
                    onChange={(e) => updateMarketplaceFilters({ experience: e.target.value })}
                    className="w-full dev-select !h-[34px] xl:!h-[36px]"
                  >
                    <option value="">All Experience</option>
                    <option value="3">3+ years</option>
                    <option value="5">5+ years</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="filter-availability" className="block text-[11.5px] xl:text-[12.5px] text-[#344054] mb-1">
                    Availability
                  </label>
                  <select
                    id="filter-availability"
                    name="availability"
                    value={marketplaceFilters.availability}
                    onChange={(e) => updateMarketplaceFilters({ availability: e.target.value })}
                    className="w-full dev-select !h-[34px] xl:!h-[36px]"
                  >
                    <option value="">All Availability</option>
                    <option value="Available Now">Available Now</option>
                    <option value="Busy">Busy</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="filter-max-rate" className="block text-[11.5px] xl:text-[12.5px] text-[#344054] mb-1">
                    Hourly Rate
                  </label>
                  <select
                    id="filter-max-rate"
                    name="maxRate"
                    value={marketplaceFilters.maxRate}
                    onChange={(e) => updateMarketplaceFilters({ maxRate: e.target.value })}
                    className="w-full dev-select !h-[34px] xl:!h-[36px]"
                  >
                    <option value="">Any Range</option>
                    <option value="35">Up to $35</option>
                    <option value="45">Up to $45</option>
                    <option value="50">Up to $50</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="filter-location" className="block text-[11.5px] xl:text-[12.5px] text-[#344054] mb-1">
                    Location
                  </label>
                  <select
                    id="filter-location"
                    name="location"
                    value={marketplaceFilters.location}
                    onChange={(e) => updateMarketplaceFilters({ location: e.target.value })}
                    className="w-full dev-select !h-[34px] xl:!h-[36px]"
                  >
                    <option value="">All Locations</option>
                    {marketplaceLocations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <span className="hidden lg:block w-[1px] h-[44px] bg-[#cfdded] self-end mb-0.5" />

                <div className="min-w-0">
                  <label htmlFor="filter-sort" className="block text-[11.5px] xl:text-[12.5px] text-[#344054] mb-1">
                    Sort By
                  </label>
                  <select
                    id="filter-sort"
                    name="sortBy"
                    value={marketplaceFilters.sortBy}
                    onChange={(e) => updateMarketplaceFilters({ sortBy: e.target.value })}
                    className="w-full dev-select !h-[34px] xl:!h-[36px]"
                  >
                    <option value="">Best Match</option>
                    <option value="Highest Rated">Highest Rated</option>
                    <option value="Lowest Rate">Lowest Rate</option>
                    <option value="Most Projects">Most Projects</option>
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-3 lg:col-span-1 flex flex-wrap items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyAvailableDraft(marketplaceFilters.availability === 'Available Now');
                      setMoreFiltersOpen(true);
                    }}
                    className="dev-btn dev-soft h-[34px] xl:h-[36px] px-3 text-[12.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    More Filters
                  </button>
                  <button
                    type="button"
                    onClick={resetMarketplaceFilters}
                    className="dev-btn h-[34px] xl:h-[36px] px-3 text-[12.5px] font-medium whitespace-nowrap"
                    style={{
                      color: '#d92d20',
                      background: '#fdf0f2',
                      borderColor: '#f7caca',
                    }}
                  >
                    Clear All
                  </button>
                </div>
              </div>
            )}
          </header>

          {/* Route Main Content occupying 100% remaining space */}
          <main className="flex-1 min-h-0 min-w-0 overflow-hidden">{children}</main>
        </div>
      </div>

      {/* More Filters Modal */}
      {moreFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setMoreFiltersOpen(false)}
          className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#0b2545]/35 backdrop-blur-[3px]"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[390px] dev-modal p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-semibold text-[#101828]">More Filters</h2>
              <button
                type="button"
                onClick={() => setMoreFiltersOpen(false)}
                className="dev-btn w-8 h-8 grid place-items-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex items-center gap-2.5 text-[14px] text-[#344054] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailableDraft}
                onChange={(e) => setOnlyAvailableDraft(e.target.checked)}
                className="w-4 h-4 accent-[#2f6bff]"
              />
              Available now only
            </label>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoreFiltersOpen(false)}
                className="dev-btn dev-soft h-9 px-4 text-[13px] font-medium"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  updateMarketplaceFilters({
                    availability: onlyAvailableDraft ? 'Available Now' : '',
                  });
                  setMoreFiltersOpen(false);
                }}
                className="dev-btn dev-blue h-9 px-4 text-[13px] font-medium"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateProjectModal />
      <NotificationToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        onRead={(id) => void markNotificationRead(id)}
      />
    </div>
  );
}

export function ClientDashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <ClientWorkspaceProvider>
      <ClientShellInner>{children}</ClientShellInner>
    </ClientWorkspaceProvider>
  );
}
