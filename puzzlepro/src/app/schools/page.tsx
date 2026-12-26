"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getStoredAccessToken, hydrateClientSession, clearClientSession } from "@/lib/auth/clientSession";
import { fetchOrganisations, fetchUsers, fetchSubscriptions, fetchGroups, saveUser, assignWorld, type GroupApiItem } from "@/services/api";
import type { Organisation, PlatformUser } from "@/app/controls/page";
import {
  IconWorld,
  IconTrophy,
  IconUsers,
  IconBuildingSkyscraper,
  IconCheck,
  IconPlayerPlay,
  IconKey,
  IconBook,
  IconLayoutDashboard,
  IconPlus,
  IconX,
  IconSettings,
  IconCopy,
  IconExternalLink,
} from "@tabler/icons-react";
import { PuzzleProDashboardLayout, DashboardMenuItem } from "@/components/layout/ModernDashboardLayout";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";

interface CodingCohort {
  id: string;
  campus: string;
  className: string;
  studentsCount: number;
  assignedWorldId: number;
  assignedWorldTitle: string;
  avgXp: number;
  completionRate: number;
  userIds: string[];
}

const WORLDS = [
  { id: 1, title: "World 1: Jungle Logic (Sequences & Directions)", levels: 106 },
  { id: 2, title: "World 2: Cyber Canyon (Loops & Autonomous Sprites)", levels: 106 },
  { id: 3, title: "World 3: Deep Sea Rover (Conditionals & Sensors)", levels: 106 },
  { id: 4, title: "World 4: Orbital Station (Functions & Game Physics)", levels: 106 },
  { id: 5, title: "World 5: Neural Nexus (JavaScript & AI Agents)", levels: 106 },
  { id: 6, title: "World 6: Robotics Arena (Autonomous Capstone)", levels: 106 },
];

function resolveActiveOrgId(): string {
  if (typeof window === "undefined") return "";
  const urlOrg = new URLSearchParams(window.location.search).get("orgId");
  if (urlOrg) return urlOrg;
  const activeOrg = localStorage.getItem("puzzlepro_active_org_id");
  if (activeOrg) return activeOrg;
  try {
    const raw = localStorage.getItem("puzzlepro_school_session");
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.orgId || parsed?.organisationId || parsed?.id || "";
    }
  } catch {}
  return "";
}

function generateStudentCode(): string {
  return String(Math.floor(10000000 + Math.random() * 90000000));
}

export default function PuzzleProSchoolsConsole() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [orgId, setOrgId] = useState<string>("");
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [selectedCohortFilter, setSelectedCohortFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentEmail, setNewStudentEmail] = useState("");
  const [newStudentGroup, setNewStudentGroup] = useState("JSS 1 Gold");
  const [newStudentWorldId, setNewStudentWorldId] = useState<number>(1);
  const [isSavingStudent, setIsSavingStudent] = useState(false);
  const [seatLimit, setSeatLimit] = useState<number>(500);
  const [seatLimitError, setSeatLimitError] = useState<string | null>(null);
  const [groups, setGroups] = useState<GroupApiItem[]>([]);
  const [copiedGroupKey, setCopiedGroupKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const localAuthed = Boolean(
        getStoredAccessToken() ||
          localStorage.getItem("puzzlepro_school_session") ||
          localStorage.getItem("puzzlepro_admin_session") ||
          sessionStorage.getItem("puzzlepro_student_user")
      );
      if (localAuthed) {
        if (active) setAuthChecked(true);
        return;
      }
      const session = await hydrateClientSession();
      if (!active) return;
      if (session?.authenticated) {
        setAuthChecked(true);
      } else {
        router.replace("/controls");
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!authChecked) return;
    let active = true;
    const resolvedOrgId = resolveActiveOrgId();
    setOrgId(resolvedOrgId);

    if (!resolvedOrgId) {
      setIsLoadingData(false);
      return;
    }

    setIsLoadingData(true);
    Promise.all([
      fetchOrganisations(undefined, resolvedOrgId),
      fetchUsers(resolvedOrgId),
      fetchSubscriptions(),
      fetchGroups(resolvedOrgId),
    ])
      .then(([orgs, fetchedUsers, subs, fetchedGroups]) => {
        if (!active) return;
        if (orgs && orgs.length > 0) {
          setOrganisation(orgs[0]);
        }
        setUsers(fetchedUsers || []);
        setGroups(fetchedGroups || []);
        const matchedSub = (subs || []).find((s) => s.organisationId === resolvedOrgId);
        if (matchedSub && typeof matchedSub.seats === "number") {
          setSeatLimit(matchedSub.seats);
        }
      })
      .finally(() => {
        if (active) setIsLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [authChecked]);

  const handleLogout = async () => {
    await clearClientSession();
    localStorage.removeItem("puzzlepro_school_session");
    localStorage.removeItem("puzzlepro_admin_session");
    localStorage.removeItem("puzzlepro_family_session");
    sessionStorage.removeItem("puzzlepro_student_user");
    router.replace("/controls");
  };

  const cohorts = useMemo<CodingCohort[]>(() => {
    const grouped = new Map<string, PlatformUser[]>();
    for (const u of users) {
      const key = (u.groupName || "Default Cohort").trim() || "Default Cohort";
      const list = grouped.get(key) || [];
      list.push(u);
      grouped.set(key, list);
    }
    const orgName = organisation?.name || "School Workspace";
    return Array.from(grouped.entries()).map(([groupName, members]) => {
      const assignedWorldId = members[0]?.assignedWorldId || 1;
      const world = WORLDS.find((w) => w.id === assignedWorldId) || WORLDS[0];
      const totalXp = members.reduce((sum, m) => sum + (m.totalXP || 0), 0);
      const avgXp = members.length > 0 ? Math.round(totalXp / members.length) : 0;
      const completionRate = Math.min(100, Math.round((avgXp / 3000) * 100));
      return {
        id: groupName,
        campus: orgName,
        className: groupName,
        studentsCount: members.length,
        assignedWorldId: world.id,
        assignedWorldTitle: world.title,
        avgXp,
        completionRate,
        userIds: members.map((m) => m.id),
      };
    });
  }, [users, organisation]);

  const leaderboardUsers = useMemo(() => {
    return [...users]
      .sort((a, b) => (b.totalXP || 0) - (a.totalXP || 0))
      .slice(0, 10);
  }, [users]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Redirecting to login...
      </div>
    );
  }

  const filteredCohorts = cohorts.filter((c) => {
    const matchesFilter = selectedCohortFilter === "ALL" || c.className === selectedCohortFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.campus.toLowerCase().includes(q) ||
      c.className.toLowerCase().includes(q) ||
      c.assignedWorldTitle.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const handleAssignWorld = async (cohortId: string, worldId: number) => {
    const cohort = cohorts.find((c) => c.id === cohortId);
    if (!cohort) return;
    setUsers((prev) =>
      prev.map((u) =>
        cohort.userIds.includes(u.id) ? { ...u, assignedWorldId: worldId } : u
      )
    );
    await Promise.all(cohort.userIds.map((uid) => assignWorld(uid, worldId)));
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !orgId) return;
    if (seatLimit > 0 && users.length >= seatLimit) {
      setSeatLimitError(`Seat limit reached (${users.length}/${seatLimit}). Upgrade your plan in Settings & Billing.`);
      return;
    }
    setSeatLimitError(null);
    setIsSavingStudent(true);
    try {
      const created = await saveUser({
        name: newStudentName.trim(),
        email: newStudentEmail.trim().toLowerCase(),
        studentCode: generateStudentCode(),
        role: "student",
        organisationId: orgId,
        organisationName: organisation?.name || "School Workspace",
        groupName: newStudentGroup.trim() || "Default Cohort",
        assignedWorldId: newStudentWorldId,
      });
      if (created) {
        setUsers((prev) => [...prev, created]);
        setNewStudentName("");
        setNewStudentEmail("");
        setShowAddStudentModal(false);
        fetchGroups(orgId).then((refreshed) => setGroups(refreshed || []));
      }
    } finally {
      setIsSavingStudent(false);
    }
  };

  const totalStudents = users.length;
  const avgMastery =
    cohorts.length > 0
      ? Math.round((cohorts.reduce((sum, c) => sum + c.completionRate, 0) / cohorts.length) * 10) / 10
      : 0;
  const topCohort = [...cohorts].sort((a, b) => b.avgXp - a.avgXp)[0];
  const orgDisplayName = organisation?.name || "School Workspace";
  const primaryGroupCode = groups[0]?.code || "";

  const findGroupForCohort = (className: string): GroupApiItem | undefined => {
    const target = className.trim().toLowerCase();
    const matched = groups.find((g) => (g.name || "").trim().toLowerCase() === target);
    if (matched) return matched;
    return groups.length === 1 ? groups[0] : undefined;
  };

  const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const schoolMenuItems: DashboardMenuItem[] = [
    { key: "schools", label: "Dashboard", icon: <IconLayoutDashboard className="w-6 h-6" />, href: orgId ? `/schools?orgId=${orgId}` : "/schools" },
    { key: "codes", label: "Students & Codes", icon: <IconKey className="w-6 h-6" />, href: orgId ? `/schools/students?orgId=${orgId}` : "/schools/students" },
    { key: "settings", label: "Settings & Billing", icon: <IconSettings className="w-6 h-6" />, href: orgId ? `/schools/settings?orgId=${orgId}` : "/schools/settings" },
  ];

  return (
    <PuzzleProDashboardLayout
      portalName="School"
      portalSubtitle={orgDisplayName}
      userName="School Coordinator"
      userEmail={orgDisplayName}
      userAvatar="/images/character2.jpg"
      orgId={orgId}
      menuItems={schoolMenuItems}
      activeMenuKey="schools"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search class cohorts, students, or coding worlds..."
      onLogout={handleLogout}
    >
      <MotionRise>
        {/* Header (matching tutorspro dashboard header) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              {orgDisplayName}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              School Workspace • {totalStudents} active coders across {cohorts.length} cohorts
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {orgId && (
              <button
                type="button"
                onClick={() => {
                  if (seatLimit > 0 && users.length >= seatLimit) {
                    setSeatLimitError(`Seat limit reached (${users.length}/${seatLimit}). Upgrade your plan in Settings & Billing.`);
                    return;
                  }
                  setSeatLimitError(null);
                  setShowAddStudentModal(true);
                }}
                className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
              >
                <IconPlus className="w-4 h-4 text-blue-600" strokeWidth={2} />
                Add Student
              </button>
            )}
            <Link
              href={orgId ? `/schools/students?orgId=${orgId}` : "/schools/students"}
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
            >
              <IconKey className="w-4 h-4 text-blue-600" strokeWidth={2} />
              Students &amp; Codes
            </Link>
            <Link
              href={orgId ? `/studio?orgId=${orgId}` : "/studio"}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2"
            >
              <IconPlayerPlay className="w-4 h-4" strokeWidth={2} />
              Launch Code Studio
            </Link>
          </div>
        </div>

        {/* Top Metric Cards (tutorspro 4-card aspect-square grid) */}
        {primaryGroupCode && (
          <div className="mb-5 bg-white rounded-[1.5rem] p-4 md:p-5 shadow-sm border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <IconKey className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                    School Group Code
                  </span>
                  <span className="font-mono text-lg font-bold tracking-widest text-gray-900">
                    {primaryGroupCode}
                  </span>
                  {groups.length > 1 && (
                    <span className="text-xs text-gray-500">
                      ({groups.length} cohort codes)
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Students enter this 6-digit code on <span className="font-semibold text-gray-700">/codes</span> to look up their 8-digit studio login code.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyGroupText("primary-code", primaryGroupCode)}
                className="px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedGroupKey === "primary-code" ? (
                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <IconCopy className="w-3.5 h-3.5" />
                )}
                {copiedGroupKey === "primary-code" ? "Copied" : "Copy Code"}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyGroupText(
                    "primary-link",
                    `${typeof window !== "undefined" ? window.location.origin : "https://games.resultspro.ng"}/codes?code=${encodeURIComponent(primaryGroupCode)}`
                  )
                }
                className="px-3.5 py-2 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedGroupKey === "primary-link" ? (
                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <IconCopy className="w-3.5 h-3.5" />
                )}
                {copiedGroupKey === "primary-link" ? "Link Copied" : "Copy /codes Link"}
              </button>
              <Link
                href={`/codes?code=${encodeURIComponent(primaryGroupCode)}`}
                className="px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <IconExternalLink className="w-3.5 h-3.5" />
                Open /codes
              </Link>
            </div>
          </div>
        )}
        {seatLimitError && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center justify-between gap-3">
            <span>{seatLimitError}</span>
            <Link
              href={orgId ? `/schools/settings?orgId=${orgId}` : "/schools/settings"}
              className="font-bold underline shrink-0"
            >
              Upgrade Plan
            </Link>
          </div>
        )}
        <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {/* Card 1: Hero Accent */}
          <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-xl font-medium text-white/90">Cohorts</h3>
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
                <IconBuildingSkyscraper className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <div className="flex items-baseline gap-2">
                <h2 className="text-5xl font-bold tracking-tight text-white">{cohorts.length}</h2>
                <span className="text-white/80 font-medium">Active</span>
              </div>
              <p className="text-sm text-white/75 mt-2 font-medium truncate">
                {orgDisplayName}
              </p>
            </div>
          </div>

          {/* Card 2: Cohort Mastery */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Cohort Mastery</h3>
              <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <IconTrophy className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{avgMastery}%</h2>
              <div className="w-full bg-gray-100 rounded-full h-2 mt-4 mb-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(avgMastery, 100)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 font-medium">
                Average challenge completion across cohorts
              </p>
            </div>
          </div>

          {/* Card 3: Enrolled Coders */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Enrolled Coders</h3>
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <IconUsers className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{totalStudents}</h2>
              <p className="text-xs text-gray-500 font-medium mt-3">
                Active across {cohorts.length} synced class cohorts
              </p>
            </div>
          </div>

          {/* Card 4: Dark Feature Card */}
          <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-lg font-medium text-blue-200">Top Cohort</h3>
              <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
                <IconBook className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <h4 className="text-xl font-bold text-white mb-1 truncate">
                {topCohort ? topCohort.className : "JSS 1 Gold"}
              </h4>
              <p className="text-sm text-slate-400 mb-4 truncate">
                {topCohort ? `${topCohort.campus} · ${topCohort.avgXp.toLocaleString()} Avg XP` : "636 Coding Quests"}
              </p>
              <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
                <IconWorld className="w-4 h-4" strokeWidth={2} />
                636 LEVELS
              </div>
            </div>
          </div>
        </MotionStagger>

        {/* Main Content Grid (tutorspro 7-column asymmetric layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          {/* Left 4 cols: Cohort World Assignments */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  School Class Cohorts
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {["ALL", ...cohorts.map((c) => c.className)].map((camp) => (
                    <button
                      key={camp}
                      type="button"
                      onClick={() => setSelectedCohortFilter(camp)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        selectedCohortFilter === camp
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {camp === "ALL" ? "All" : camp}
                    </button>
                  ))}
                </div>
              </div>

              {isLoadingData ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  Loading school workspace cohorts...
                </p>
              ) : filteredCohorts.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-gray-500">
                    {users.length === 0
                      ? "No students enrolled in this school workspace yet."
                      : "No class cohorts match your current filter."}
                  </p>
                  {orgId && users.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAddStudentModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
                    >
                      <IconPlus className="w-4 h-4" />
                      Add First Student
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCohorts.map((cohort) => (
                    <div
                      key={cohort.id}
                      className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-gray-900">
                            {cohort.className}
                            <span className="text-xs font-medium text-gray-500 ml-2">
                              — {cohort.campus}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {cohort.studentsCount} {cohort.studentsCount === 1 ? "student" : "students"} · {cohort.avgXp.toLocaleString()} avg XP
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                          <IconCheck className="w-3.5 h-3.5" />
                          {cohort.completionRate}%
                        </span>
                      </div>

                      {(() => {
                        const cohortGroup = findGroupForCohort(cohort.className);
                        if (!cohortGroup?.code) return null;
                        const copyKey = `cohort-${cohort.id}`;
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-gray-200">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                Group Code
                              </span>
                              <span className="font-mono text-xs font-bold tracking-widest text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                                {cohortGroup.code}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyGroupText(copyKey, cohortGroup.code || "")}
                                className="text-xs font-semibold text-gray-700 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                              >
                                {copiedGroupKey === copyKey ? (
                                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <IconCopy className="w-3.5 h-3.5" />
                                )}
                                {copiedGroupKey === copyKey ? "Copied" : "Copy"}
                              </button>
                              <Link
                                href={`/codes?code=${encodeURIComponent(cohortGroup.code)}`}
                                className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                              >
                                /codes
                                <IconExternalLink className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                          Assigned World
                        </span>
                        <select
                          value={cohort.assignedWorldId}
                          onChange={(e) =>
                            handleAssignWorld(cohort.id, Number(e.target.value))
                          }
                          className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                        >
                          {WORLDS.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 3 cols: Isolated School Leaderboard & Curriculum Overview */}
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-amber-50 text-amber-700 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  School Leaderboard
                </span>
                <span className="text-xs font-semibold text-gray-500">
                  {leaderboardUsers.length} Ranked
                </span>
              </div>
              {leaderboardUsers.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">
                  Student rankings will appear here once explorers earn XP.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {leaderboardUsers.map((student, idx) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 border border-gray-100"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-gray-900 truncate">
                            {student.name}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate">
                            {student.groupName || "Default Cohort"} · Code {student.studentCode}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-blue-600 shrink-0 ml-2">
                        {(student.totalXP || 0).toLocaleString()} XP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-purple-50 text-purple-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Curriculum Worlds (1–6)
                </span>
                <Link href={orgId ? `/studio?orgId=${orgId}` : "/studio"} className="text-xs font-semibold text-blue-600 hover:underline">
                  Open Studio
                </Link>
              </div>
              <div className="space-y-3">
                {WORLDS.map((world) => {
                  const assignedCount = cohorts.filter(
                    (c) => c.assignedWorldId === world.id
                  ).length;
                  return (
                    <div
                      key={world.id}
                      className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 truncate">
                          {world.title}
                        </div>
                        <div className="text-xs text-gray-500">
                          {world.levels} progressive quests
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            assignedCount > 0
                              ? "bg-blue-50 text-blue-600"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {assignedCount} {assignedCount === 1 ? "cohort" : "cohorts"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {showAddStudentModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <form
              onSubmit={handleAddStudent}
              className="w-full max-w-md bg-white rounded-3xl p-6 shadow-xl border border-gray-100 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-900">Add Student to {orgDisplayName}</h3>
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(false)}
                  className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
                >
                  <IconX className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">Student Full Name</label>
                <input
                  type="text"
                  required
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder="e.g. Chidinma Okafor"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">
                  Email (optional — allows email + code sign-in)
                </label>
                <input
                  type="email"
                  value={newStudentEmail}
                  onChange={(e) => setNewStudentEmail(e.target.value)}
                  placeholder="student@school.edu (optional)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">Class Cohort</label>
                <input
                  type="text"
                  required
                  value={newStudentGroup}
                  onChange={(e) => setNewStudentGroup(e.target.value)}
                  placeholder="e.g. JSS 1 Gold"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">Assigned World</label>
                <select
                  value={newStudentWorldId}
                  onChange={(e) => setNewStudentWorldId(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                >
                  {WORLDS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingStudent}
                  className="px-5 py-2 rounded-full text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {isSavingStudent ? "Saving..." : "Create Student & Code"}
                </button>
              </div>
            </form>
          </div>
        )}
      </MotionRise>
    </PuzzleProDashboardLayout>
  );
}
