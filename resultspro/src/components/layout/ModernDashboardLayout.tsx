"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ArrowsRightLeftIcon,
  CheckBadgeIcon,
} from "@heroicons/react/24/outline";
import { useCampusProContext } from "../../context/CampusProContext";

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

export type ResultsProRole = "STUDENT" | "TEACHER" | "PARENT" | "SCHOOL_ADMIN";

export interface RoleProfile {
  id: string;
  role: ResultsProRole;
  portalName: string;
  fullName: string;
  subtitle: string;
  email: string;
  avatar: string;
  slug: string;
  accentColor: string;
}

interface ModernDashboardLayoutProps {
  sidebarContent: React.ReactNode;
  headerContent?: React.ReactNode;
  children: React.ReactNode;
}

export function ModernDashboardLayout({
  sidebarContent,
  headerContent,
  children,
}: ModernDashboardLayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [isLocalDev, setIsLocalDev] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { schoolName, branches, staff, parentProfile } = useCampusProContext();

  useEffect(() => {
    if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
      const host = window.location.hostname.toLowerCase();
      setIsLocalDev(
        host === "localhost" ||
          host === "127.0.0.1" ||
          host.endsWith(".localhost") ||
          host.endsWith(".local") ||
          host.endsWith(".nip.io") ||
          host.endsWith(".sslip.io") ||
          /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
      );
    }
    try {
      const saved = localStorage.getItem("resultspro_sidebar_collapsed");
      if (saved === "true") setIsCollapsed(true);
    } catch {
      // ignore
    }
  }, []);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("resultspro_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const roleProfiles: RoleProfile[] = useMemo(() => {
    const branchNames =
      branches.length > 0
        ? branches.map((b) => b.name.split("·")[0].trim()).join(", ")
        : "Multi-Campus Network";

    const principalStaff =
      staff.find(
        (s) =>
          s.designation?.toLowerCase().includes("principal") ||
          s.designation?.toLowerCase().includes("hod")
      ) || staff[0];
    const teacherStaff =
      staff.find((s) => s.cadre === "TEACHING" && s.id !== principalStaff?.id) ||
      staff[1] ||
      staff[0];

    const mainPrincipalName =
      branches.find((b) => b.is_main)?.principal_name ||
      (principalStaff
        ? `${principalStaff.title} ${principalStaff.full_name}`.trim()
        : "Dr. Olufemi Adeleke");

    const teacherFullName = teacherStaff
      ? `${teacherStaff.title} ${teacherStaff.full_name}`.trim()
      : "Engr. David Adeleke";
    const teacherSubtitle = teacherStaff
      ? `${teacherStaff.designation} · ${teacherStaff.assigned_arm_name || teacherStaff.department}`
      : `STEM & Mathematics Lead · ${branches[0]?.name || "Main Campus"}`;

    const activeWard = parentProfile.activeWard || parentProfile.wards[0];
    const parentName = parentProfile.name || "Mrs. Sarah Adeleke-Okonkwo";
    const parentSubtitle = activeWard
      ? `Parent of ${activeWard.name} (${activeWard.class_name} ${activeWard.arm_name})`
      : `Verified Guardian · ${schoolName}`;

    const studentName = activeWard?.name || "Alex Adeleke-Okonkwo";
    const studentSubtitle = activeWard
      ? `${activeWard.class_name} ${activeWard.arm_name} · ${activeWard.admission_number}`
      : "JSS 2 Gold · SCH/2026/0188";

    return [
      {
        id: "role-student",
        role: "STUDENT",
        portalName: "Student Portal",
        fullName: studentName,
        subtitle: studentSubtitle,
        email: "alex.adeleke@laurel.scholars.ng",
        avatar: "/photo04.jpeg",
        slug: "/dashboard",
        accentColor: "#146ef5",
      },
      {
        id: "role-teacher",
        role: "TEACHER",
        portalName: "Teacher Portal",
        fullName: teacherFullName,
        subtitle: teacherSubtitle,
        email: teacherStaff?.email || "david.adeleke@laurel.scholars.ng",
        avatar: "/photo02.jpeg",
        slug: "/dashboard/teacher",
        accentColor: "#10b981",
      },
      {
        id: "role-parent",
        role: "PARENT",
        portalName: "Parent Portal",
        fullName: parentName,
        subtitle: parentSubtitle,
        email: parentProfile.email || "sarah.adeleke@gmail.com",
        avatar: "/photo03.jpeg",
        slug: "/dashboard/parent",
        accentColor: "#8b5cf6",
      },
      {
        id: "role-principal",
        role: "SCHOOL_ADMIN",
        portalName: "Principal Portal",
        fullName: mainPrincipalName,
        subtitle: `${schoolName} (${branchNames})`,
        email: branches.find((b) => b.is_main)?.principal_email || "principal@laurel.scholars.ng",
        avatar: "/photo01.jpeg",
        slug: "/dashboard/admin",
        accentColor: "#f59e0b",
      },
    ];
  }, [schoolName, branches, staff, parentProfile]);

  const getActiveProfile = (): RoleProfile => {
    if (pathname.startsWith("/dashboard/admin") || pathname.startsWith("/dashboard/broadsheet") || pathname.startsWith("/dashboard/scratch-cards")) return roleProfiles[3];
    if (pathname.startsWith("/dashboard/teacher")) return roleProfiles[1];
    if (pathname.startsWith("/dashboard/parent")) return roleProfiles[2];
    return roleProfiles[0];
  };

  const activeProfile = getActiveProfile();

  const handleSelectProfile = (profile: RoleProfile) => {
    try {
      document.cookie = `user_role=${profile.role}; path=/; max-age=86400; SameSite=Lax`;
    } catch {
      // ignore
    }
    setSwitcherOpen(false);
    router.push(profile.slug);
  };

  return (
    <SidebarContext.Provider
      value={{ isCollapsed, toggleSidebar, setCollapsed: setIsCollapsed }}
    >
      <div className="dashboard-page min-h-screen bg-[#f9fafc] font-sans text-gray-900 flex relative">
        {/* Sidebar Wrapper - Sticky with Floating Collapse Button */}
        <div
          className={`relative shrink-0 transition-all duration-300 ease-in-out ${
            isCollapsed ? "w-[84px]" : "w-[280px]"
          }`}
        >
          <aside className="w-full bg-white border-r border-gray-100 flex flex-col justify-between py-4 h-screen sticky top-0 overflow-y-auto overflow-x-hidden custom-scrollbar transition-all duration-300 ease-in-out">
            {sidebarContent}
          </aside>

          {/* Floating Collapse / Expand Button */}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={isCollapsed ? "Expand sidebar menu" : "Collapse sidebar menu"}
            title={isCollapsed ? "Expand menu" : "Collapse menu"}
            style={{
              position: "fixed",
              top: "28px",
              left: isCollapsed ? "68px" : "264px",
              zIndex: 50,
              transition:
                "left 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.15s ease, background-color 0.15s ease",
            }}
            className="w-8 h-8 rounded-full bg-white border border-gray-200 shadow-lg hover:shadow-xl hover:border-[#146ef5] text-gray-600 hover:text-[#146ef5] flex items-center justify-center cursor-pointer active:scale-95"
          >
            {isCollapsed ? (
              <ChevronRightIcon className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <ChevronLeftIcon className="w-4 h-4 stroke-[2.5]" />
            )}
          </button>
        </div>

        {/* Main Content Area - Native Scroll */}
        <main className="flex-1 flex flex-col min-h-screen min-w-0">
          {/* Header */}
          {headerContent && (
            <header className="h-24 px-6 flex items-center justify-between shrink-0 sticky top-0 bg-[#f9fafc] z-10">
              {headerContent}
            </header>
          )}

          {/* Dashboard Content */}
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 px-6 pb-20 min-w-0 max-w-full"
          >
            {children}
          </motion.div>
        </main>

        {/* ── Floating "SWITCH ROLES" Profile Switcher (Local Dev Only) ── */}
        {isLocalDev && (
          <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
          {/* Expanded Profile List Popover */}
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
                  {roleProfiles.length} Profiles
                </span>
              </div>

              <div className="p-2.5 max-h-[380px] overflow-y-auto space-y-1.5">
                {roleProfiles.map((prof) => {
                  const isCurrent = activeProfile.id === prof.id;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => handleSelectProfile(prof)}
                      className={`w-full text-left p-3 rounded-2xl flex items-center gap-3.5 transition-all cursor-pointer ${
                        isCurrent
                          ? "bg-blue-50/90 border border-[#146ef5]/40 shadow-sm"
                          : "hover:bg-gray-50 border border-transparent"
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

          {/* Floating Trigger Pill */}
          <button
            type="button"
            onClick={() => setSwitcherOpen((prev) => !prev)}
            className="group bg-white hover:bg-gray-50 text-gray-900 pl-2.5 pr-4 py-2 rounded-full shadow-xl hover:shadow-2xl border border-gray-200 flex items-center gap-3 transition-all cursor-pointer active:scale-95"
          >
            <div className="relative">
              <img
                src={activeProfile.avatar}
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
              <ChevronUpIcon
                className={`w-4 h-4 stroke-[2.5] transition-transform duration-200 ${
                  switcherOpen ? "rotate-180" : ""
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
