"use client";

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import {
  ArrowsRightLeftIcon,
  ChevronUpIcon,
  CheckBadgeIcon,
} from '@heroicons/react/24/outline';

interface ModernDashboardLayoutProps {
  sidebarContent: React.ReactNode;
  headerContent?: React.ReactNode;
  children: React.ReactNode;
  isCollapsed?: boolean;
}

interface RoleProfile {
  id: string;
  role: 'TUTOR' | 'STUDENT' | 'PARENT';
  portalName: string;
  fullName: string;
  subtitle: string;
  slug: string;
  avatar: string;
  accentColor: string;
}

const ROLE_PROFILES: RoleProfile[] = [
  {
    id: 'tutor',
    role: 'TUTOR',
    portalName: 'Tutor',
    fullName: 'Adaeze Okafor',
    subtitle: 'Mathematics & Physics Specialist',
    slug: '/tutor/dashboard',
    avatar: '/avatars/character1.jpg',
    accentColor: '#146ef5',
  },
  {
    id: 'student',
    role: 'STUDENT',
    portalName: 'Student',
    fullName: 'Daniel Bello',
    subtitle: 'SSS 2 Learner · Exam Mastery',
    slug: '/student/dashboard',
    avatar: '/avatars/character5.jpg',
    accentColor: '#10b981',
  },
  {
    id: 'parent',
    role: 'PARENT',
    portalName: 'Parent',
    fullName: 'Mrs. Funke Bello',
    subtitle: 'Guardian · Weekly Reports',
    slug: '/parent/dashboard',
    avatar: '/avatars/character9.jpg',
    accentColor: '#f59e0b',
  },
];

export function ModernDashboardLayout({ sidebarContent, headerContent, children, isCollapsed = false }: ModernDashboardLayoutProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [isLocalDev, setIsLocalDev] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, setAuth } = useAuthStore();

  useEffect(() => {
    setMounted(true);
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
  }, []);

  const getActiveProfile = (): RoleProfile => {
    if (pathname.startsWith('/student')) return ROLE_PROFILES[1];
    if (pathname.startsWith('/parent')) return ROLE_PROFILES[2];
    if (pathname.startsWith('/tutor')) return ROLE_PROFILES[0];
    const userRole = String(user?.role || '').toUpperCase();
    if (userRole === 'STUDENT') return ROLE_PROFILES[1];
    if (userRole === 'PARENT') return ROLE_PROFILES[2];
    return ROLE_PROFILES[0];
  };

  const activeProfile = getActiveProfile();
  const activeUserName = mounted ? user?.full_name || user?.name || activeProfile.fullName : activeProfile.fullName;
  const activeUserAvatar = mounted ? user?.avatarUrl || user?.avatar_url || activeProfile.avatar : activeProfile.avatar;

  const handleSelectProfile = (profile: RoleProfile) => {
    if (user) {
      setAuth(
        {
          ...user,
          role: profile.role,
        },
        token || '',
        null
      );
    } else {
      setAuth(
        {
          id: `dev-${profile.id}`,
          email: `${profile.id}@tutorspro.ng`,
          full_name: profile.fullName,
          name: profile.fullName,
          avatar_url: profile.avatar,
          avatarUrl: profile.avatar,
          role: profile.role,
          account_status: 'ACTIVE',
          mfa_enabled: false,
          createdAt: new Date().toISOString(),
        },
        token || '',
        null
      );
    }
    document.cookie = `user_role=${profile.role}; path=/; max-age=86400; SameSite=Lax`;
    setSwitcherOpen(false);
    router.push(profile.slug);
  };

  return (
    <div className="dashboard-page min-h-screen bg-[#f9fafc] font-sans text-gray-900 flex relative transition-all duration-300">
      {/* Sidebar - Sticky */}
      <aside className={`${isCollapsed ? 'w-[80px]' : 'w-[280px]'} bg-white border-r border-gray-100 flex flex-col justify-between py-4 shrink-0 h-screen sticky top-0 z-[60] transition-all duration-300 overflow-y-auto custom-scrollbar`}>
        {sidebarContent}
      </aside>

      {/* Main Content Area - Native Scroll */}
      <main className="flex-1 flex flex-col min-h-screen">
        {/* Header */}
        {headerContent && (
          <header className="h-24 px-6 flex items-center justify-between shrink-0 sticky top-0 bg-[#f9fafc] z-10">
            {headerContent}
          </header>
        )}

        {/* Dashboard Content */}
        <div className="flex-1 px-6 pb-6">
          {children}
        </div>
      </main>

      {/* Floating "SWITCH ROLES" Profile Switcher (Local Dev Only) */}
      {isLocalDev && (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
          {switcherOpen && (
            <div className="mb-3 w-[340px] bg-white rounded-3xl shadow-2xl border border-gray-200/90 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
              <div className="px-5 py-4 bg-gradient-to-r from-[#0D1060] to-[#1A1FA8] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowsRightLeftIcon className="w-4 h-4 text-white" />
                  <span className="text-xs font-bold uppercase tracking-widest">
                    Switch Role Profile
                  </span>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white/90">
                  {ROLE_PROFILES.length} Profiles
                </span>
              </div>

              <div className="p-2.5 max-h-[380px] overflow-y-auto space-y-1.5">
                {ROLE_PROFILES.map((prof) => {
                  const isCurrent = activeProfile.id === prof.id;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => handleSelectProfile(prof)}
                      className={`w-full text-left p-3 rounded-2xl flex items-center gap-3.5 transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-blue-50/90 border border-[#146ef5]/40 shadow-sm'
                          : 'hover:bg-gray-50 border border-transparent'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={prof.avatar}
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
                              <CheckBadgeIcon className="w-3 h-3" /> Active
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-gray-900 truncate">
                          {isCurrent ? activeUserName : prof.fullName}
                        </div>
                        <div className="text-[11px] text-gray-500 truncate">
                          {isCurrent && mounted && user?.email ? user.email : prof.subtitle}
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
                src={activeUserAvatar}
                alt={activeUserName}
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
                {activeUserName}
              </div>
            </div>

            <div className="w-7 h-7 rounded-full bg-gray-100 group-hover:bg-[#146ef5] group-hover:text-white text-gray-600 flex items-center justify-center transition-colors">
              <ChevronUpIcon
                className={`w-4 h-4 stroke-[2.5] transition-transform duration-200 ${
                  switcherOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
