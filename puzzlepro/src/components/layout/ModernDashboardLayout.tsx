'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  IconChevronLeft as TablerChevronLeft,
  IconChevronRight as TablerChevronRight,
  IconChevronUp as TablerChevronUp,
  IconArrowsLeftRight as TablerArrowsLeftRight,
  IconCircleCheck as TablerCircleCheck,
  IconSearch as TablerSearch,
  IconMenu2 as TablerMenu2,
  IconX as TablerX,
  IconBell as TablerBell,
  IconKey as TablerKey,
  IconHelpCircle as TablerHelpCircle,
  IconLogout as TablerLogout,
  IconSchool as TablerSchool,
  IconUsers as TablerUsers,
  IconShieldCheck as TablerShieldCheck,
  IconCode as TablerCode,
} from '@tabler/icons-react';
import { getCdnUrl, getCharacterAvatarUrl } from '@/utils/cdn';

interface SidebarContextType {
  isCollapsed: boolean;
  toggleSidebar: () => void;
  setCollapsed: (v: boolean) => void;
}

const SidebarContext = createContext<SidebarContextType>({
  isCollapsed: false,
  toggleSidebar: () => {},
  setCollapsed: () => {},
});

export const useSidebar = () => useContext(SidebarContext);

export interface PortalProfile {
  id: string;
  portalName: string;
  fullName: string;
  subtitle: string;
  avatar: string;
  slug: string;
  accentColor: string;
}

export const PUZZLEPRO_PORTAL_PROFILES: PortalProfile[] = [
  {
    id: 'portal-schools',
    portalName: 'School Console',
    fullName: 'Coordinator / Educator',
    subtitle: 'Cohort Coding Worlds & CampusPRO Sync',
    avatar: '/images/character2.jpg',
    slug: '/schools',
    accentColor: '#146ef5',
  },
  {
    id: 'portal-families',
    portalName: 'Family Portal',
    fullName: 'Parent / Guardian',
    subtitle: 'Ward Coding Adventure & Robotics Progress',
    avatar: '/images/character5.jpg',
    slug: '/families',
    accentColor: '#10b981',
  },
  {
    id: 'portal-controls',
    portalName: 'Admin Controls',
    fullName: 'Platform Administrator',
    subtitle: 'Organisations, Access Codes & Subscriptions',
    avatar: '/images/character1.jpg',
    slug: '/controls',
    accentColor: '#f59e0b',
  },
  {
    id: 'portal-studio',
    portalName: 'Code Studio',
    fullName: 'Student Explorer',
    subtitle: '636 Interactive Coding Quests',
    avatar: '/images/character8.jpg',
    slug: '/studio',
    accentColor: '#8b5cf6',
  },
];

interface ModernDashboardLayoutProps {
  sidebarContent: React.ReactNode;
  headerContent?: React.ReactNode;
  children: React.ReactNode;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function ModernDashboardLayout({
  sidebarContent,
  headerContent,
  children,
  mobileOpen = false,
  onCloseMobile,
}: ModernDashboardLayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [isLocalDev, setIsLocalDev] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
      const host = window.location.hostname.toLowerCase();
      setIsLocalDev(
        host === 'localhost' ||
          host === '127.0.0.1' ||
          host.endsWith('.localhost') ||
          host.endsWith('.local') ||
          host.endsWith('.nip.io') ||
          host.endsWith('.sslip.io') ||
          /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
      );
    }
    try {
      const saved = localStorage.getItem('puzzlepro_sidebar_collapsed');
      if (saved === 'true') setIsCollapsed(true);
    } catch {
      // ignore
    }
  }, []);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('puzzlepro_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const getActiveProfile = (): PortalProfile => {
    if (pathname?.startsWith('/families')) return PUZZLEPRO_PORTAL_PROFILES[1];
    if (pathname?.startsWith('/controls')) return PUZZLEPRO_PORTAL_PROFILES[2];
    if (pathname?.startsWith('/schools')) return PUZZLEPRO_PORTAL_PROFILES[0];
    return PUZZLEPRO_PORTAL_PROFILES[0];
  };

  const activeProfile = getActiveProfile();

  return (
    <SidebarContext.Provider value={{ isCollapsed, toggleSidebar, setCollapsed: setIsCollapsed }}>
      <div className="dashboard-page min-h-screen bg-[#f9fafc] font-sans text-gray-900 flex relative transition-all duration-300">
        {/* Desktop Sticky Sidebar (matching tutorspro) */}
        <aside
          className={`hidden lg:flex ${
            isCollapsed ? 'w-[80px]' : 'w-[280px]'
          } bg-white border-r border-gray-100 flex-col justify-between py-4 shrink-0 h-screen sticky top-0 z-[60] transition-all duration-300 overflow-y-auto`}
        >
          {sidebarContent}
        </aside>

        {/* Desktop Sidebar Collapse Toggle */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isCollapsed ? 'Expand sidebar menu' : 'Collapse sidebar menu'}
          title={isCollapsed ? 'Expand menu' : 'Collapse menu'}
          style={{
            position: 'fixed',
            top: '28px',
            left: isCollapsed ? '66px' : '266px',
            zIndex: 65,
            transition:
              'left 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.15s ease, background-color 0.15s ease',
          }}
          className="hidden lg:flex w-7 h-7 rounded-full bg-white border border-gray-200 shadow-sm hover:shadow-md hover:border-[#146ef5] text-gray-500 hover:text-[#146ef5] items-center justify-center cursor-pointer active:scale-95"
        >
          {isCollapsed ? (
            <TablerChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
          ) : (
            <TablerChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
          )}
        </button>

        {/* Mobile Drawer Sidebar */}
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-[70] flex">
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={onCloseMobile}
            />
            <aside className="relative z-10 w-[280px] max-w-[85vw] bg-white border-r border-gray-100 flex flex-col justify-between py-4 h-full overflow-y-auto shadow-2xl">
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center cursor-pointer"
              >
                <TablerX className="w-4 h-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content Area (matching tutorspro) */}
        <main className="flex-1 flex flex-col min-h-screen min-w-0">
          {headerContent && (
            <header className="h-24 px-6 flex items-center justify-between shrink-0 sticky top-0 bg-[#f9fafc] z-10">
              {headerContent}
            </header>
          )}

          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 px-6 pb-6 min-w-0"
          >
            {children}
          </motion.div>
        </main>

        {/* Floating Portal Switcher (Local Dev Only — matching tutorspro) */}
        {isLocalDev && (
          <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
            {switcherOpen && (
              <div className="mb-3 w-[340px] bg-white rounded-3xl shadow-2xl border border-gray-200/90 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
                <div className="px-5 py-4 bg-gradient-to-r from-[#0D1060] to-[#1A1FA8] text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TablerArrowsLeftRight className="w-4 h-4 text-white" />
                    <span className="text-xs font-bold uppercase tracking-widest">
                      Switch Role Profile
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white/90">
                    {PUZZLEPRO_PORTAL_PROFILES.length} Profiles
                  </span>
                </div>

                <div className="p-2.5 max-h-[380px] overflow-y-auto space-y-1.5">
                  {PUZZLEPRO_PORTAL_PROFILES.map((prof) => {
                    const isCurrent = activeProfile.id === prof.id;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => {
                          setSwitcherOpen(false);
                          router.push(prof.slug);
                        }}
                        className={`w-full text-left p-3 rounded-2xl flex items-center gap-3.5 transition-all cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-50/90 border border-[#146ef5]/40 shadow-sm'
                            : 'hover:bg-gray-50 border border-transparent'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <img
                            src={getCharacterAvatarUrl(prof.avatar)}
                            alt={prof.fullName}
                            className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-sm"
                          />
                          <span
                            className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white"
                            style={{ backgroundColor: prof.accentColor }}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#146ef5]">
                              {prof.portalName}
                            </span>
                            {isCurrent && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                <TablerCircleCheck className="w-3 h-3" /> Active
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-gray-900 truncate">
                            {prof.fullName}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate">
                            {prof.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              className="group bg-white hover:bg-gray-50 text-gray-900 pl-2.5 pr-4 py-2 rounded-full shadow-xl hover:shadow-2xl border border-gray-200 flex items-center gap-3 transition-all cursor-pointer active:scale-95"
            >
              <div className="relative">
                <img
                  src={getCharacterAvatarUrl(activeProfile.avatar)}
                  alt={activeProfile.fullName}
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#146ef5]"
                />
                <span
                  className="absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white"
                  style={{ backgroundColor: activeProfile.accentColor }}
                />
              </div>

              <div className="text-left mr-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#146ef5] leading-none mb-1 flex items-center gap-1">
                  <span>Switch Roles</span>
                  <span className="text-gray-300">·</span>
                  <span>{activeProfile.portalName}</span>
                </div>
                <div className="text-xs font-bold text-gray-900 leading-none">
                  {activeProfile.fullName}
                </div>
              </div>

              <div className="w-7 h-7 rounded-full bg-gray-100 group-hover:bg-[#146ef5] group-hover:text-white text-gray-600 flex items-center justify-center transition-colors">
                <TablerChevronUp
                  className={`w-4 h-4 stroke-[2.5] transition-transform duration-200 ${
                    switcherOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>
          </div>
        )}
      </div>
    </SidebarContext.Provider>
  );
}

export interface DashboardMenuItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
}

interface PuzzleProDashboardLayoutProps {
  children: React.ReactNode;
  portalName: string;
  portalSubtitle: string;
  userName: string;
  userEmail: string;
  userAvatar?: string;
  menuItems?: DashboardMenuItem[];
  activeMenuKey?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  headerRight?: React.ReactNode;
  onLogout?: () => void;
}

function SidebarContentInner({
  portalName,
  portalSubtitle,
  userName,
  userEmail,
  userAvatar,
  menuItems,
  activeMenuKey,
  onLogout,
  onNavigateMobile,
}: {
  portalName: string;
  portalSubtitle: string;
  userName: string;
  userEmail: string;
  userAvatar: string;
  menuItems: DashboardMenuItem[];
  activeMenuKey?: string;
  onLogout?: () => void;
  onNavigateMobile: () => void;
}) {
  const { isCollapsed } = useSidebar();
  const pathname = usePathname();

  const defaultPortalLinks: DashboardMenuItem[] = [
    { key: 'schools', label: 'School Console', icon: <TablerSchool className="w-6 h-6" />, href: '/schools' },
    { key: 'families', label: 'Family Portal', icon: <TablerUsers className="w-6 h-6" />, href: '/families' },
    { key: 'controls', label: 'Admin Controls', icon: <TablerShieldCheck className="w-6 h-6" />, href: '/controls' },
  ];

  const itemsToRender = menuItems.length > 0 ? menuItems : defaultPortalLinks;

  return (
    <div className="flex flex-col justify-between h-full">
      <div>
        {/* Brand Logo (matching tutorspro px-8 mb-6) */}
        <div className={`${isCollapsed ? 'px-3 flex justify-center' : 'px-8'} mb-6 shrink-0 transition-all`}>
          <Link
            href="/"
            title="PuzzlePRO Home"
            className="flex items-center gap-3 text-decoration-none"
          >
            <Image
              src={getCdnUrl('/monkey1.svg')}
              alt="PuzzlePRO"
              width={48}
              height={48}
              className="w-12 h-12 object-contain shrink-0"
              priority
            />
            {!isCollapsed && (
              <div className="flex flex-col leading-tight">
                <span className="text-xl font-extrabold text-[#0D1060] tracking-tight">
                  PuzzlePRO
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#146ef5]">
                  {portalName}
                </span>
              </div>
            )}
          </Link>
        </div>

        {/* Primary Menu Section (matching tutorspro px-6 space-y-1, text-lg, left indicator bar) */}
        <div className={`${isCollapsed ? 'px-2' : 'px-6'} space-y-1 transition-all`}>
          {!isCollapsed && (
            <p className="px-2 text-xs font-semibold text-gray-400 tracking-wider uppercase mb-3">
              PUZZLEPRO ({portalName.toUpperCase()})
            </p>
          )}
          {itemsToRender.map((item) => {
            const active = activeMenuKey
              ? activeMenuKey === item.key
              : Boolean(item.href && pathname === item.href);

            const className = `w-full flex items-center ${
              isCollapsed ? 'justify-center px-2 py-2' : 'gap-3 px-4 py-2'
            } text-lg rounded-xl font-normal relative transition-colors cursor-pointer ${
              active
                ? 'text-[#146ef5] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-8 before:bg-[#146ef5] before:rounded-full'
                : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`;

            if (item.onClick) {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    item.onClick?.();
                    onNavigateMobile();
                  }}
                  title={isCollapsed ? item.label : undefined}
                  className={className}
                >
                  <span className="shrink-0 flex items-center justify-center">{item.icon}</span>
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            }

            return (
              <Link
                key={item.key}
                href={item.href || '/'}
                onClick={onNavigateMobile}
                title={isCollapsed ? item.label : undefined}
                className={className}
              >
                <span className="shrink-0 flex items-center justify-center">{item.icon}</span>
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>

        {/* SYSTEM Section (matching tutorspro px-6 mt-8 space-y-1 + border-t) */}
        <div className={`${isCollapsed ? 'px-2 mt-6' : 'px-6 mt-8'} space-y-1 transition-all`}>
          {!isCollapsed && (
            <p className="px-2 text-xs font-semibold text-gray-400 tracking-wider uppercase mb-3">
              SYSTEM
            </p>
          )}

          <div className="pt-4 mt-4 border-t border-gray-100 space-y-1">
            <Link
              href="/studio"
              onClick={onNavigateMobile}
              title={isCollapsed ? 'Code Studio' : undefined}
              className={`flex items-center ${
                isCollapsed ? 'justify-center px-2 py-2' : 'gap-3 px-4 py-2'
              } text-lg rounded-xl font-normal text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors`}
            >
              <TablerCode className="w-6 h-6 shrink-0" />
              {!isCollapsed && <span className="truncate">Code Studio</span>}
            </Link>

            <Link
              href="/codes"
              onClick={onNavigateMobile}
              title={isCollapsed ? 'Student Codes' : undefined}
              className={`flex items-center ${
                isCollapsed ? 'justify-center px-2 py-2' : 'gap-3 px-4 py-2'
              } text-lg rounded-xl font-normal text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors`}
            >
              <TablerKey className="w-6 h-6 shrink-0" />
              {!isCollapsed && <span className="truncate">Student Codes</span>}
            </Link>

            <Link
              href="/contact"
              onClick={onNavigateMobile}
              title={isCollapsed ? 'Support' : undefined}
              className={`flex items-center ${
                isCollapsed ? 'justify-center px-2 py-2' : 'gap-3 px-4 py-2'
              } text-lg rounded-xl font-normal text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors`}
            >
              <TablerHelpCircle className="w-6 h-6 shrink-0" />
              {!isCollapsed && <span className="truncate">Support</span>}
            </Link>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onNavigateMobile();
                }}
                title={isCollapsed ? 'Logout' : undefined}
                className={`flex w-full text-left items-center ${
                  isCollapsed ? 'justify-center px-2 py-2' : 'gap-3 px-4 py-2'
                } text-lg text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-xl font-normal transition-colors cursor-pointer`}
              >
                <TablerLogout className="w-6 h-6 shrink-0" />
                {!isCollapsed && <span className="truncate">Logout</span>}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Profile Card (matching tutorspro rounded-[1.5rem] p-6) */}
      <div className={`${isCollapsed ? 'px-2 flex justify-center' : 'px-6'} mt-8`}>
        {isCollapsed ? (
          <div
            title={`${userName} · ${portalName}`}
            className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#146ef5] shadow-md shrink-0"
          >
            <img
              src={getCharacterAvatarUrl(userAvatar)}
              alt={userName}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div
            className="rounded-[1.5rem] p-6 text-white relative overflow-hidden shadow-lg bg-cover bg-center"
            style={{ backgroundImage: `url('${getCdnUrl('/photo02.jpeg')}')` }}
          >
            <div className="absolute inset-0 bg-[#0D1060]/70 mix-blend-multiply" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1060]/90 to-transparent" />

            <div className="w-10 h-10 rounded-full flex items-center justify-center mb-4 relative z-10 shadow-sm border-2 border-white/50 overflow-hidden bg-white/20 backdrop-blur-sm">
              <img
                src={getCharacterAvatarUrl(userAvatar)}
                alt={userName}
                className="w-full h-full object-cover"
              />
            </div>
            <h4 className="font-normal text-lg leading-tight mb-1 relative z-10 truncate">
              {userName}
            </h4>
            <p className="text-[10px] text-gray-300 mb-6 relative z-10 truncate">
              {userEmail || portalSubtitle}
            </p>

            <Link
              href="/studio"
              className="block text-center w-full bg-[#146ef5] hover:bg-[#105bd1] transition-colors text-white text-xs font-semibold py-3 rounded-full relative z-10 shadow-md"
            >
              Launch Code Studio
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export function PuzzleProDashboardLayout({
  children,
  portalName,
  portalSubtitle,
  userName,
  userEmail,
  userAvatar = '/images/character1.jpg',
  menuItems = [],
  activeMenuKey,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  headerRight,
  onLogout,
}: PuzzleProDashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <ModernDashboardLayout
      mobileOpen={mobileOpen}
      onCloseMobile={() => setMobileOpen(false)}
      sidebarContent={
        <SidebarContentInner
          portalName={portalName}
          portalSubtitle={portalSubtitle}
          userName={userName}
          userEmail={userEmail}
          userAvatar={userAvatar}
          menuItems={menuItems}
          activeMenuKey={activeMenuKey}
          onLogout={onLogout}
          onNavigateMobile={() => setMobileOpen(false)}
        />
      }
      headerContent={
        <>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 rounded-xl bg-white border border-gray-200 text-gray-700 flex items-center justify-center shrink-0 shadow-sm cursor-pointer"
            >
              <TablerMenu2 className="w-5 h-5" />
            </button>

            <div className="relative w-full max-w-md md:w-96">
              <TablerSearch className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange?.(e.target.value)}
                readOnly={!onSearchChange}
                placeholder={searchPlaceholder}
                className="w-full bg-white border border-white focus:border-gray-200 outline-none rounded-xl py-3 pl-12 pr-12 text-sm text-gray-700 shadow-sm transition-colors placeholder:text-gray-400"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {headerRight}
            <Link
              href="/codes"
              aria-label="Student Access Codes"
              className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-gray-500 shadow-sm hover:text-gray-900 transition-colors relative"
            >
              <TablerBell className="w-5 h-5" />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
            </Link>
            <div className="flex items-center gap-3 ml-2 border-l border-gray-200 pl-6">
              <div className="w-10 h-10 bg-indigo-100 rounded-full overflow-hidden flex items-center justify-center border-2 border-white shadow-sm shrink-0">
                <img
                  src={getCharacterAvatarUrl(userAvatar)}
                  alt={userName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="hidden md:block">
                <p className="text-sm font-bold text-gray-900 leading-tight">{userName}</p>
                <p className="text-xs text-gray-500">{userEmail || portalName}</p>
              </div>
            </div>
          </div>
        </>
      }
    >
      {children}
    </ModernDashboardLayout>
  );
}
