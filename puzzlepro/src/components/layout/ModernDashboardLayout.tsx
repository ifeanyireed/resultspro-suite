'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconArrowsLeftRight,
  IconCircleCheck,
  IconSearch,
  IconMenu2,
  IconX,
  IconPlayerPlay,
  IconKey,
  IconHelpCircle,
  IconLogout,
  IconSchool,
  IconUsers,
  IconShieldCheck,
  IconCode,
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
    slug: '/',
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
      <div className="dashboard-page min-h-screen bg-[#f9fafc] font-sans text-gray-900 flex relative">
        {/* Desktop Sticky Sidebar */}
        <div
          className={`hidden lg:block relative shrink-0 transition-all duration-300 ease-in-out ${
            isCollapsed ? 'w-[84px]' : 'w-[280px]'
          }`}
        >
          <aside className="w-full bg-white border-r border-gray-100 flex flex-col justify-between py-4 h-screen sticky top-0 overflow-y-auto overflow-x-hidden transition-all duration-300 ease-in-out">
            {sidebarContent}
          </aside>

          {/* Floating Collapse / Expand Button */}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={isCollapsed ? 'Expand sidebar menu' : 'Collapse sidebar menu'}
            title={isCollapsed ? 'Expand menu' : 'Collapse menu'}
            style={{
              position: 'fixed',
              top: '28px',
              left: isCollapsed ? '68px' : '264px',
              zIndex: 50,
              transition:
                'left 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.15s ease, background-color 0.15s ease',
            }}
            className="w-8 h-8 rounded-full bg-white border border-gray-200 shadow-lg hover:shadow-xl hover:border-[#146ef5] text-gray-600 hover:text-[#146ef5] flex items-center justify-center cursor-pointer active:scale-95"
          >
            {isCollapsed ? (
              <IconChevronRight className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <IconChevronLeft className="w-4 h-4 stroke-[2.5]" />
            )}
          </button>
        </div>

        {/* Mobile Drawer Sidebar */}
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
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
                <IconX className="w-4 h-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col min-h-screen min-w-0">
          {headerContent && (
            <header className="h-24 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 bg-[#f9fafc]/95 backdrop-blur-sm z-10">
              {headerContent}
            </header>
          )}

          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 px-4 sm:px-6 pb-20 min-w-0 max-w-full"
          >
            {children}
          </motion.div>
        </main>

        {/* Floating Portal Switcher (Local Dev Only) */}
        {isLocalDev && (
          <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end">
            {switcherOpen && (
              <div className="mb-3 w-[330px] bg-white rounded-3xl shadow-2xl border border-gray-200/90 overflow-hidden">
                <div className="px-5 py-4 bg-gradient-to-r from-[#0D1060] to-[#1A1FA8] text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <IconArrowsLeftRight className="w-4 h-4 text-white" />
                    <span className="text-xs font-bold uppercase tracking-widest">
                      Switch Portal View
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white/90">
                    {PUZZLEPRO_PORTAL_PROFILES.length} Portals
                  </span>
                </div>

                <div className="p-2.5 max-h-[360px] overflow-y-auto space-y-1.5">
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
                                <IconCircleCheck className="w-3 h-3" /> Active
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
                  <span>Switch Portals</span>
                  <span className="text-gray-300">·</span>
                  <span>{activeProfile.portalName}</span>
                </div>
                <div className="text-xs font-bold text-gray-900 leading-none">
                  {activeProfile.fullName}
                </div>
              </div>

              <div className="w-7 h-7 rounded-full bg-gray-100 group-hover:bg-[#146ef5] group-hover:text-white text-gray-600 flex items-center justify-center transition-colors">
                <IconChevronUp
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
    { key: 'schools', label: 'School Console', icon: <IconSchool className="w-5 h-5" />, href: '/schools' },
    { key: 'families', label: 'Family Portal', icon: <IconUsers className="w-5 h-5" />, href: '/families' },
    { key: 'controls', label: 'Admin Controls', icon: <IconShieldCheck className="w-5 h-5" />, href: '/controls' },
  ];

  const itemsToRender = menuItems.length > 0 ? menuItems : defaultPortalLinks;

  return (
    <div className="flex flex-col justify-between h-full">
      <div>
        {/* Brand Logo */}
        <div className={`${isCollapsed ? 'px-3 flex justify-center' : 'px-6'} mb-6 pt-1 transition-all`}>
          <Link
            href="/"
            title="PuzzlePRO Code Studio"
            className="flex items-center gap-3 text-decoration-none"
          >
            <Image
              src={getCdnUrl('/monkey1.svg')}
              alt="PuzzlePRO"
              width={40}
              height={40}
              className="w-10 h-10 object-contain shrink-0"
            />
            {!isCollapsed && (
              <div className="flex flex-col leading-tight">
                <span className="text-lg font-extrabold text-[#0D1060] tracking-tight">
                  PuzzlePRO
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#146ef5]">
                  {portalName}
                </span>
              </div>
            )}
          </Link>
        </div>

        {/* MENU Section */}
        <div className={`${isCollapsed ? 'px-2' : 'px-5'} space-y-1 transition-all`}>
          {!isCollapsed && (
            <p className="px-3 text-[11px] font-semibold text-gray-400 tracking-wider uppercase mb-2.5">
              MENU
            </p>
          )}
          {itemsToRender.map((item) => {
            const active = activeMenuKey
              ? activeMenuKey === item.key
              : Boolean(item.href && pathname === item.href);

            const className = `w-full flex items-center ${
              isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-4 py-2.5'
            } text-sm rounded-xl font-medium relative transition-colors cursor-pointer ${
              active
                ? 'text-[#146ef5] bg-blue-50/70 font-semibold before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-7 before:bg-[#146ef5] before:rounded-full'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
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

        {/* GENERAL Section */}
        <div
          className={`${
            isCollapsed ? 'px-2 mt-6 pt-4 border-t border-gray-100' : 'px-5 mt-8 pt-6 border-t border-gray-100'
          } space-y-1 transition-all`}
        >
          {!isCollapsed && (
            <p className="px-3 text-[11px] font-semibold text-gray-400 tracking-wider uppercase mb-2.5">
              GENERAL
            </p>
          )}

          <Link
            href="/"
            onClick={onNavigateMobile}
            title={isCollapsed ? 'Code Studio' : undefined}
            className={`flex items-center ${
              isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-4 py-2.5'
            } text-sm rounded-xl font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors`}
          >
            <IconCode className="w-5 h-5 shrink-0" />
            {!isCollapsed && <span className="truncate">Code Studio</span>}
          </Link>

          <Link
            href="/codes"
            onClick={onNavigateMobile}
            title={isCollapsed ? 'Student Access Codes' : undefined}
            className={`flex items-center ${
              isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-4 py-2.5'
            } text-sm rounded-xl font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors`}
          >
            <IconKey className="w-5 h-5 shrink-0" />
            {!isCollapsed && <span className="truncate">Student Codes</span>}
          </Link>

          <Link
            href="/contact"
            onClick={onNavigateMobile}
            title={isCollapsed ? 'Help & Support' : undefined}
            className={`flex items-center ${
              isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-4 py-2.5'
            } text-sm rounded-xl font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors`}
          >
            <IconHelpCircle className="w-5 h-5 shrink-0" />
            {!isCollapsed && <span className="truncate">Help &amp; Support</span>}
          </Link>

          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onLogout();
                onNavigateMobile();
              }}
              title={isCollapsed ? 'Sign Out' : undefined}
              className={`flex w-full items-center ${
                isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-4 py-2.5'
              } text-sm text-gray-600 hover:text-red-600 hover:bg-red-50/70 rounded-xl font-medium transition-colors cursor-pointer`}
            >
              <IconLogout className="w-5 h-5 shrink-0" />
              {!isCollapsed && <span className="truncate">Sign Out</span>}
            </button>
          )}
        </div>
      </div>

      {/* Bottom Profile Card */}
      <div className={`${isCollapsed ? 'px-2 flex justify-center' : 'px-5'} mt-8`}>
        {isCollapsed ? (
          <div
            title={`${userName} · ${portalName}`}
            className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#146ef5] shadow-md shrink-0"
          >
            <img
              src={getCharacterAvatarUrl(userAvatar)}
              alt={userName}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div
            className="rounded-[1.5rem] p-5 text-white relative overflow-hidden shadow-lg bg-cover bg-center"
            style={{ backgroundImage: "url('/photo02.jpeg')" }}
          >
            <div className="absolute inset-0 bg-[#0D1060]/80 mix-blend-multiply" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1060]/95 to-transparent" />

            <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3 relative z-10 shadow-sm border-2 border-white/50 overflow-hidden bg-white/20">
              <img
                src={getCharacterAvatarUrl(userAvatar)}
                alt={userName}
                className="w-full h-full object-cover"
              />
            </div>
            <h4 className="font-semibold text-base leading-tight mb-0.5 relative z-10 truncate">
              {userName}
            </h4>
            <p className="text-[11px] text-gray-300 mb-4 relative z-10 truncate">
              {userEmail || portalSubtitle}
            </p>

            <Link
              href="/"
              className="w-full bg-[#146ef5] hover:bg-[#105bd1] transition-colors text-white text-xs font-semibold py-2.5 rounded-full relative z-10 shadow-md flex items-center justify-center gap-1.5"
            >
              <IconPlayerPlay className="w-3.5 h-3.5" />
              <span>Launch Code Studio</span>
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
  searchPlaceholder = 'Search cohorts, worlds, or student codes...',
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
              className="lg:hidden w-10 h-10 rounded-xl bg-white border border-gray-200 text-gray-700 flex items-center justify-center shrink-0 shadow-xs cursor-pointer"
            >
              <IconMenu2 className="w-5 h-5" />
            </button>

            <div className="relative w-full max-w-md">
              <IconSearch className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange?.(e.target.value)}
                readOnly={!onSearchChange}
                placeholder={searchPlaceholder}
                className="w-full bg-white border border-gray-200/80 focus:border-[#146ef5] outline-none rounded-xl py-2.5 pl-11 pr-14 text-sm text-gray-700 shadow-sm transition-colors placeholder:text-gray-400"
              />
              <div className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 items-center gap-1 bg-gray-100 rounded px-1.5 py-0.5 border border-gray-200">
                <span className="text-[10px] font-medium text-gray-500">⌘</span>
                <span className="text-[10px] font-medium text-gray-500">F</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerRight}
            <div className="hidden sm:flex items-center gap-2.5 pl-2 pr-3 py-1.5 bg-white border border-gray-200/80 rounded-full shadow-xs">
              <img
                src={getCharacterAvatarUrl(userAvatar)}
                alt={userName}
                className="w-7 h-7 rounded-full object-cover"
              />
              <div className="leading-tight">
                <div className="text-xs font-bold text-gray-900">{userName}</div>
                <div className="text-[10px] font-medium text-[#146ef5]">{portalName}</div>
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
