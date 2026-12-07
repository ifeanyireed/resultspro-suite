"use client";

import React, { useMemo, useState, useEffect, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import {
  PlayCircleIcon,
  ChartBarIcon,
  CameraIcon,
  ShieldExclamationIcon,
  SparklesIcon,
  AcademicCapIcon,
  TicketIcon,
  DocumentTextIcon,
  MagnifyingGlassIcon,
  EnvelopeIcon,
  BellIcon,
  QuestionMarkCircleIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";
import {
  ModernDashboardLayout,
  useSidebar,
} from "@/components/layout/ModernDashboardLayout";
import {
  CampusProProvider,
  useCampusProContext,
} from "@/context/CampusProContext";

interface SidebarNavItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}

function ResultsProSidebarContent({
  menuItems,
  isActive,
  activeProfile,
  onLogout,
}: {
  menuItems: SidebarNavItem[];
  isActive: (href: string) => boolean;
  activeProfile: {
    roleName: string;
    fullName: string;
    subtitle: string;
    email: string;
    avatar: string;
  };
  onLogout: () => void;
}) {
  const { isCollapsed } = useSidebar();

  return (
    <div className="flex flex-col justify-between h-full">
      <div>
        {/* Logo */}
        <div
          className={`${
            isCollapsed ? "px-3 flex justify-center" : "px-8"
          } mb-6 transition-all`}
        >
          <Link href="/dashboard" title="ResultsPRO">
            <Image
              src="/logo.png"
              alt="ResultsPRO"
              width={isCollapsed ? 44 : 300}
              height={isCollapsed ? 44 : 80}
              className={
                isCollapsed
                  ? "w-11 h-11 object-contain"
                  : "w-auto h-20 object-contain"
              }
            />
          </Link>
        </div>

        {/* Menu Sections */}
        <div className={`${isCollapsed ? "px-2" : "px-6"} space-y-1 transition-all`}>
          {!isCollapsed && (
            <p className="px-2 text-xs font-semibold text-gray-400 tracking-wider mb-3">
              MENU
            </p>
          )}
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={isCollapsed ? item.label : undefined}
                className={`flex items-center ${
                  isCollapsed ? "justify-center px-2 py-2.5" : "gap-3 px-4 py-2"
                } text-lg rounded-xl font-normal relative transition-colors ${
                  active
                    ? "text-[#146ef5] bg-blue-50/50 before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-8 before:bg-[#146ef5] before:rounded-full"
                    : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                <Icon className="w-6 h-6 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>

        {/* General Section */}
        <div
          className={`${
            isCollapsed ? "px-2 mt-6 pt-4 border-t border-gray-100" : "px-6 mt-10"
          } space-y-1 transition-all`}
        >
          {!isCollapsed && (
            <p className="px-2 text-xs font-semibold text-gray-400 tracking-wider mb-3">
              GENERAL
            </p>
          )}

          <Link
            href="/check"
            title={isCollapsed ? "Check Result (PIN)" : undefined}
            className={`flex items-center ${
              isCollapsed ? "justify-center px-2 py-2.5" : "gap-3 px-4 py-2"
            } text-lg rounded-xl font-normal relative transition-colors text-gray-500 hover:text-gray-900 hover:bg-gray-50`}
          >
            <TicketIcon className="w-6 h-6 shrink-0" />
            {!isCollapsed && <span className="truncate">Check Result (PIN)</span>}
          </Link>

          <Link
            href="/support"
            title={isCollapsed ? "Help" : undefined}
            className={`flex items-center ${
              isCollapsed ? "justify-center px-2 py-2.5" : "gap-3 px-4 py-2"
            } text-lg rounded-xl font-normal relative transition-colors text-gray-500 hover:text-gray-900 hover:bg-gray-50`}
          >
            <QuestionMarkCircleIcon className="w-6 h-6 shrink-0" />
            {!isCollapsed && <span className="truncate">Help</span>}
          </Link>

          <button
            type="button"
            onClick={onLogout}
            title={isCollapsed ? "Logout" : undefined}
            className={`flex w-full items-center ${
              isCollapsed ? "justify-center px-2 py-2.5" : "gap-3 px-4 py-2"
            } text-lg text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-xl font-normal relative transition-colors border-transparent cursor-pointer`}
          >
            <ArrowRightOnRectangleIcon className="w-6 h-6 shrink-0" />
            {!isCollapsed && <span className="truncate">Logout</span>}
          </button>
        </div>
      </div>

      {/* User Info Card */}
      <div className={`${isCollapsed ? "px-2 flex justify-center" : "px-6"} mt-8`}>
        {isCollapsed ? (
          <div
            title={activeProfile.fullName}
            className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#146ef5] shadow-md shrink-0"
          >
            <Image
              src={activeProfile.avatar}
              alt={activeProfile.fullName}
              width={44}
              height={44}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div
            className="rounded-[1.5rem] p-6 text-white relative overflow-hidden shadow-lg bg-cover bg-center"
            style={{ backgroundImage: "url('/photo07.jpeg')" }}
          >
            <div className="absolute inset-0 bg-[#0D1060]/70 mix-blend-multiply" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1060]/90 to-transparent" />

            <div className="w-10 h-10 rounded-full flex items-center justify-center mb-4 relative z-10 shadow-sm border-2 border-white/50 overflow-hidden bg-white/20 backdrop-blur-sm">
              <Image
                src={activeProfile.avatar}
                alt={activeProfile.fullName}
                width={40}
                height={40}
                className="w-full h-full object-cover"
              />
            </div>
            <h4 className="font-normal text-lg leading-tight mb-1 relative z-10">
              {activeProfile.fullName}
            </h4>
            <p className="text-[10px] text-gray-300 mb-6 relative z-10">
              {activeProfile.email}
            </p>

            <button
              type="button"
              className="w-full bg-[#146ef5] hover:bg-[#105bd1] transition-colors text-white text-xs font-semibold py-3 rounded-full relative z-10 shadow-md cursor-pointer"
            >
              View Profile
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultsProDashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const { schoolName, branches, staff, parentProfile } = useCampusProContext();
  const [loggedInUser, setLoggedInUser] = useState<{
    full_name?: string;
    name?: string;
    email?: string;
    role?: string;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        setLoggedInUser(JSON.parse(raw));
      }
    } catch {
      // Ignore malformed stored user
    }
  }, []);

  const studentItems: SidebarNavItem[] = [
    { icon: ChartBarIcon, label: "Dashboard", href: "/dashboard" },
    { icon: SparklesIcon, label: "AI Coach", href: "/dashboard/student/ai-coach" },
    { icon: DocumentTextIcon, label: "Report Card", href: "/dashboard/student/report-card" },
  ];

  const teacherItems: SidebarNavItem[] = [
    { icon: CameraIcon, label: "Marksheet OCR", href: "/dashboard/teacher" },
    { icon: ShieldExclamationIcon, label: "Result Audit", href: "/dashboard/teacher/audit" },
    { icon: SparklesIcon, label: "AI Remarks", href: "/dashboard/teacher/comments" },
    { icon: DocumentTextIcon, label: "Broadsheets", href: "/dashboard/teacher/broadsheet" },
  ];

  const parentItems: SidebarNavItem[] = [
    { icon: SparklesIcon, label: "Parent Home", href: "/dashboard/parent" },
    { icon: ChartBarIcon, label: "Ward Standing", href: "/dashboard/parent/assessments" },
    { icon: DocumentTextIcon, label: "Report Card", href: "/dashboard/parent/report-card" },
  ];

  const adminItems: SidebarNavItem[] = [
    { icon: ChartBarIcon, label: "Overview", href: "/dashboard/admin" },
    { icon: CameraIcon, label: "Marksheet OCR", href: "/dashboard/admin/ocr" },
    { icon: ShieldExclamationIcon, label: "Result Audit", href: "/dashboard/admin/audit" },
    { icon: SparklesIcon, label: "AI Remarks", href: "/dashboard/admin/comments" },
    { icon: DocumentTextIcon, label: "Broadsheets", href: "/dashboard/broadsheet" },
    { icon: TicketIcon, label: "Scratch Cards", href: "/dashboard/scratch-cards" },
  ];

  const getMenuItems = (): SidebarNavItem[] => {
    if (pathname.startsWith("/dashboard/admin") || pathname.startsWith("/dashboard/broadsheet") || pathname.startsWith("/dashboard/scratch-cards")) return adminItems;
    if (pathname.startsWith("/dashboard/teacher")) return teacherItems;
    if (pathname.startsWith("/dashboard/parent")) return parentItems;
    return studentItems;
  };

  const activeProfile = useMemo(() => {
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

    const userDisplayName = loggedInUser?.full_name || loggedInUser?.name;
    const userDisplayEmail = loggedInUser?.email;

    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/student")) {
      return {
        roleName: "Student Candidate",
        fullName: userDisplayName || studentName,
        subtitle: studentSubtitle,
        email: userDisplayEmail || "",
        avatar: "/photo04.jpeg",
      };
    }
    if (pathname.startsWith("/dashboard/teacher")) {
      return {
        roleName: "Subject Teacher",
        fullName: userDisplayName || teacherFullName,
        subtitle: teacherSubtitle,
        email: userDisplayEmail || teacherStaff?.email || "",
        avatar: "/photo02.jpeg",
      };
    }
    if (pathname.startsWith("/dashboard/parent")) {
      return {
        roleName: "Parent / Guardian",
        fullName: userDisplayName || parentName,
        subtitle: parentSubtitle,
        email: userDisplayEmail || parentProfile.email || "",
        avatar: "/photo03.jpeg",
      };
    }
    return {
      roleName: "Principal / Results Officer",
      fullName: userDisplayName || mainPrincipalName,
      subtitle: `${schoolName} (${branchNames})`,
      email:
        userDisplayEmail ||
        branches.find((b) => b.is_main)?.principal_email ||
        "",
      avatar: "/photo01.jpeg",
    };
  }, [pathname, schoolName, branches, staff, parentProfile, loggedInUser]);

  const menuItems = getMenuItems();
  const isActive = (path: string) =>
    pathname === path || (pathname === "/dashboard/student" && path === "/dashboard");

  const handleLogout = () => {
    router.push("/login");
  };

  return (
    <ModernDashboardLayout
      sidebarContent={
        <ResultsProSidebarContent
          menuItems={menuItems}
          isActive={isActive}
          activeProfile={activeProfile}
          onLogout={handleLogout}
        />
      }
      headerContent={
        <>
          <div className="relative w-96">
            <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search students, broadsheets, scratch cards..."
              className="w-full bg-white border border-white focus:border-gray-200 outline-none rounded-xl py-3 pl-12 pr-12 text-sm text-gray-700 shadow-sm transition-colors placeholder:text-gray-400"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-gray-100 rounded px-1.5 py-0.5 border border-gray-200">
              <span className="text-[10px] font-medium text-gray-500">⌘</span>
              <span className="text-[10px] font-medium text-gray-500">F</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-gray-500 shadow-sm hover:text-gray-900 transition-colors cursor-pointer"
            >
              <EnvelopeIcon className="w-5 h-5" />
            </button>
            <button
              type="button"
              className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-gray-500 shadow-sm hover:text-gray-900 transition-colors relative cursor-pointer"
            >
              <BellIcon className="w-5 h-5" />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
            </button>
            <div className="flex items-center gap-3 ml-2 border-l border-gray-200 pl-6">
              <div className="w-10 h-10 bg-gradient-to-tr from-blue-200 to-blue-100 rounded-full overflow-hidden flex items-center justify-center border-2 border-white shadow-sm">
                <img
                  src={activeProfile.avatar}
                  alt={activeProfile.fullName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="hidden md:block">
                <p className="text-sm font-bold text-gray-900 leading-tight">
                  {activeProfile.fullName}
                </p>
                <p className="text-xs text-gray-500">{activeProfile.email}</p>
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

export default function ResultsProDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CampusProProvider>
      <Suspense fallback={<div className="min-h-screen bg-[#f9fafc]" />}>
        <ResultsProDashboardShell>{children}</ResultsProDashboardShell>
      </Suspense>
    </CampusProProvider>
  );
}
