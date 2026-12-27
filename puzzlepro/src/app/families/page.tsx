"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getStoredAccessToken, hydrateClientSession, clearClientSession } from "@/lib/auth/clientSession";
import { fetchOrganisations, fetchUsers, fetchGroups, saveUser, assignWorld, type GroupApiItem } from "@/services/api";
import type { Organisation, PlatformUser } from "@/app/controls/page";
import {
  IconTrophy,
  IconWorld,
  IconPlayerPlay,
  IconCheck,
  IconUsers,
  IconAward,
  IconKey,
  IconLayoutDashboard,
  IconPlus,
  IconX,
  IconSettings,
  IconCopy,
  IconExternalLink,
} from "@tabler/icons-react";
import { PuzzleProDashboardLayout, DashboardMenuItem } from "@/components/layout/ModernDashboardLayout";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";

const PLAYER_SERVICE_URL = (
  process.env.NEXT_PUBLIC_PLAYER_SERVICE_URL ||
  process.env.NEXT_PUBLIC_USERS_API ||
  "https://resultspro-service-users.onrender.com"
).replace(/\/+$/, "");

const WORLDS = [
  { id: 1, title: "World 1: Jungle Logic (Sequences & Directions)", levels: 106 },
  { id: 2, title: "World 2: Cyber Canyon (Loops & Autonomous Sprites)", levels: 106 },
  { id: 3, title: "World 3: Deep Sea Rover (Conditionals & Sensors)", levels: 106 },
  { id: 4, title: "World 4: Orbital Station (Functions & Game Physics)", levels: 106 },
  { id: 5, title: "World 5: Neural Nexus (JavaScript & AI Agents)", levels: 106 },
  { id: 6, title: "World 6: Robotics Arena (Autonomous Capstone)", levels: 106 },
];

interface SyncedWard {
  id: string;
  name: string;
  campus: string;
  studentCode: string;
  assignedWorldId: number;
  currentWorld: string;
  currentLevel: string;
  totalXp: number;
  badges: string[];
  completion: number;
}

function resolveActiveOrgId(): string {
  if (typeof window === "undefined") return "";
  const urlOrg = new URLSearchParams(window.location.search).get("orgId");
  if (urlOrg) return urlOrg;
  const activeOrg = localStorage.getItem("puzzlepro_active_org_id");
  if (activeOrg) return activeOrg;
  try {
    const raw = localStorage.getItem("puzzlepro_family_session");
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

function deriveBadges(xp: number, completedCount: number): string[] {
  const badges: string[] = [];
  if (completedCount >= 1 || xp >= 150) badges.push("First Algorithm");
  if (completedCount >= 5 || xp >= 500) badges.push("Sequence Master");
  if (completedCount >= 15 || xp >= 1500) badges.push("Loop Architect");
  if (completedCount >= 30 || xp >= 3000) badges.push("Bug Squasher");
  return badges;
}

export default function PuzzleProFamiliesConsole() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [orgId, setOrgId] = useState("");
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [wards, setWards] = useState<SyncedWard[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [newChildName, setNewChildName] = useState("");
  const [newChildEmail, setNewChildEmail] = useState("");
  const [newChildWorldId, setNewChildWorldId] = useState<number>(1);
  const [isSavingChild, setIsSavingChild] = useState(false);
  const [groups, setGroups] = useState<GroupApiItem[]>([]);
  const [copiedGroupKey, setCopiedGroupKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const localAuthed = Boolean(
        getStoredAccessToken() ||
          localStorage.getItem("puzzlepro_family_session") ||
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
      fetchGroups(resolvedOrgId),
    ])
      .then(async ([orgs, fetchedUsers, fetchedGroups]) => {
        if (!active) return;
        const org = orgs && orgs.length > 0 ? orgs[0] : null;
        if (org) setOrganisation(org);
        setGroups(fetchedGroups || []);

        const mappedWards = await Promise.all(
          (fetchedUsers || []).map(async (u: PlatformUser): Promise<SyncedWard> => {
            const numericId = parseInt(String(u.id).replace("usr_", ""), 10);
            let totalXp = u.totalXP || 0;
            let completedCount = 0;

            if (!isNaN(numericId) && numericId > 0) {
              try {
                const res = await fetch(`${PLAYER_SERVICE_URL}/api/v1/player/progress?user_id=${numericId}`);
                const data = await res.json();
                if (data && data.success) {
                  if (typeof data.total_xp === "number") totalXp = data.total_xp;
                  if (Array.isArray(data.progress)) {
                    completedCount = data.progress.filter((p: any) => p.completed).length;
                  }
                }
              } catch {}
            }

            const world = WORLDS.find((w) => w.id === (u.assignedWorldId || 1)) || WORLDS[0];
            const completion = completedCount > 0
              ? Math.min(100, Math.round((completedCount / world.levels) * 100))
              : Math.min(100, Math.round((totalXp / 3000) * 100));

            return {
              id: u.id,
              name: u.name,
              campus: `${org?.name || "Family Workspace"}${u.groupName ? ` · ${u.groupName}` : ""}`,
              studentCode: u.studentCode,
              assignedWorldId: world.id,
              currentWorld: world.title,
              currentLevel: `Level ${Math.max(1, completedCount + 1)} of ${world.levels}`,
              totalXp,
              badges: deriveBadges(totalXp, completedCount),
              completion,
            };
          })
        );

        if (active) setWards(mappedWards);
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
    localStorage.removeItem("puzzlepro_family_session");
    localStorage.removeItem("puzzlepro_admin_session");
    localStorage.removeItem("puzzlepro_school_session");
    sessionStorage.removeItem("puzzlepro_student_user");
    router.replace("/controls");
  };

  const familyLeaderboard = useMemo(() => {
    return [...wards].sort((a, b) => b.totalXp - a.totalXp);
  }, [wards]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Redirecting to login...
      </div>
    );
  }

  const handleAssignWardWorld = async (wardId: string, worldId: number) => {
    const world = WORLDS.find((w) => w.id === worldId) || WORLDS[0];
    setWards((prev) =>
      prev.map((w) =>
        w.id === wardId
          ? { ...w, assignedWorldId: world.id, currentWorld: world.title }
          : w
      )
    );
    await assignWorld(wardId, worldId);
  };

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChildName.trim() || !orgId) return;
    setIsSavingChild(true);
    try {
      const world = WORLDS.find((w) => w.id === newChildWorldId) || WORLDS[0];
      const created = await saveUser({
        name: newChildName.trim(),
        email: newChildEmail.trim().toLowerCase(),
        studentCode: generateStudentCode(),
        role: "student",
        organisationId: orgId,
        organisationName: organisation?.name || "Family Workspace",
        groupName: organisation?.name || "Family Workspace",
        assignedWorldId: newChildWorldId,
      });
      if (created) {
        const newWard: SyncedWard = {
          id: created.id,
          name: created.name,
          campus: organisation?.name || "Family Workspace",
          studentCode: created.studentCode,
          assignedWorldId: world.id,
          currentWorld: world.title,
          currentLevel: `Level 1 of ${world.levels}`,
          totalXp: created.totalXP || 0,
          badges: deriveBadges(created.totalXP || 0, 0),
          completion: 0,
        };
        setWards((prev) => [...prev, newWard]);
        setNewChildName("");
        setNewChildEmail("");
        setShowAddChildModal(false);
        if (groups.length === 0) {
          fetchGroups(orgId).then((refreshed) => setGroups(refreshed || []));
        }
      }
    } finally {
      setIsSavingChild(false);
    }
  };

  const filteredWards = wards.filter((w) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      w.name.toLowerCase().includes(q) ||
      w.campus.toLowerCase().includes(q) ||
      w.currentWorld.toLowerCase().includes(q)
    );
  });

  const totalXp = wards.reduce((sum, w) => sum + w.totalXp, 0);
  const totalBadges = wards.reduce((sum, w) => sum + w.badges.length, 0);
  const avgMastery =
    wards.length > 0
      ? Math.round((wards.reduce((sum, w) => sum + w.completion, 0) / wards.length) * 10) / 10
      : 0;
  const leadWard = familyLeaderboard[0];
  const familyName = organisation?.name || "Family Workspace";
  const familyGroupCode = groups[0]?.code || "";

  const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const familyMenuItems: DashboardMenuItem[] = [
    { key: "families", label: "Dashboard", icon: <IconLayoutDashboard className="w-6 h-6" />, href: orgId ? `/families?orgId=${orgId}` : "/families" },
    { key: "codes", label: "Children & Codes", icon: <IconKey className="w-6 h-6" />, href: orgId ? `/families/children?orgId=${orgId}` : "/families/children" },
    { key: "settings", label: "Settings & Billing", icon: <IconSettings className="w-6 h-6" />, href: orgId ? `/families/settings?orgId=${orgId}` : "/families/settings" },
  ];

  return (
    <PuzzleProDashboardLayout
      portalName="Guardian"
      portalSubtitle={familyName}
      userName={familyName}
      userEmail={`${wards.length} Linked ${wards.length === 1 ? "Child" : "Children"}`}
      userAvatar="/images/character5.jpg"
      orgId={orgId}
      menuItems={familyMenuItems}
      activeMenuKey="families"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search children, coding worlds, or earned badges..."
      onLogout={handleLogout}
    >
      <MotionRise>
        {/* Header (matching tutorspro ParentDashboard header) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              {familyName}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Guardian Coding Report • {wards.length} linked {wards.length === 1 ? "child" : "children"} &amp; isolated family leaderboard
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {orgId && (
              <button
                type="button"
                onClick={() => setShowAddChildModal(true)}
                className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
              >
                <IconPlus className="w-4 h-4 text-blue-600" strokeWidth={2} />
                Add Child
              </button>
            )}
            <Link
              href={orgId ? `/families/children?orgId=${orgId}` : "/families/children"}
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-2"
            >
              <IconKey className="w-4 h-4 text-blue-600" strokeWidth={2} />
              Children &amp; Codes
            </Link>
            <Link
              href={orgId ? `/studio?orgId=${orgId}` : "/studio"}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2"
            >
              <IconPlayerPlay className="w-4 h-4" strokeWidth={2} />
              Open Coding Studio
            </Link>
          </div>
        </div>

        {/* Top Metric Cards (tutorspro 4-card aspect-square grid) */}
        {familyGroupCode && (
          <div className="mb-5 bg-white rounded-[1.5rem] p-4 md:p-5 shadow-sm border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <IconKey className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                    Family Group Code
                  </span>
                  <span className="font-mono text-lg font-bold tracking-widest text-gray-900">
                    {familyGroupCode}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Share on <span className="font-semibold text-gray-700">/codes</span> so your children can quickly look up their 8-digit studio access code.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyGroupText("family-code", familyGroupCode)}
                className="px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedGroupKey === "family-code" ? (
                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <IconCopy className="w-3.5 h-3.5" />
                )}
                {copiedGroupKey === "family-code" ? "Copied" : "Copy Code"}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyGroupText(
                    "family-link",
                    `${typeof window !== "undefined" ? window.location.origin : "https://games.resultspro.ng"}/codes?code=${encodeURIComponent(familyGroupCode)}`
                  )
                }
                className="px-3.5 py-2 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedGroupKey === "family-link" ? (
                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <IconCopy className="w-3.5 h-3.5" />
                )}
                {copiedGroupKey === "family-link" ? "Link Copied" : "Copy /codes Link"}
              </button>
              <Link
                href={`/codes?code=${encodeURIComponent(familyGroupCode)}`}
                className="px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <IconExternalLink className="w-3.5 h-3.5" />
                Open /codes
              </Link>
            </div>
          </div>
        )}
        <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {/* Card 1: Hero Accent */}
          <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-xl font-medium text-white/90">Child Mastery</h3>
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
                <IconUsers className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <div className="flex items-baseline gap-2">
                <h2 className="text-5xl font-bold tracking-tight text-white">{avgMastery}%</h2>
              </div>
              <p className="text-sm text-white/75 mt-2 font-medium">
                Across {wards.length} synced {wards.length === 1 ? "child" : "children"}
              </p>
            </div>
          </div>

          {/* Card 2: Combined XP */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Combined XP</h3>
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <IconTrophy className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">
                {totalXp.toLocaleString()}
              </h2>
              <div className="w-full bg-gray-100 rounded-full h-2 mt-4 mb-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${Math.min(avgMastery, 100)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 font-medium">
                Across Blockly &amp; Code Studio quests
              </p>
            </div>
          </div>

          {/* Card 3: Earned Badges */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Earned Badges</h3>
              <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <IconAward className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{totalBadges}</h2>
              <p className="text-xs text-gray-500 font-medium mt-3">
                Verified algorithmic &amp; robotics milestones
              </p>
            </div>
          </div>

          {/* Card 4: Dark Feature Card */}
          <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-lg font-medium text-blue-200">Latest Focus</h3>
              <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
                <IconWorld className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <h4 className="text-xl font-bold text-white mb-1 truncate">
                {leadWard ? leadWard.name : "No Wards Linked"}
              </h4>
              <p className="text-sm text-slate-400 mb-4 truncate">
                {leadWard ? leadWard.currentWorld : "Ward updates appear automatically."}
              </p>
              <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
                {leadWard ? leadWard.currentLevel : "ACTIVE DIGEST"}
              </div>
            </div>
          </div>
        </MotionStagger>

        {/* Main Content Grid (tutorspro 7-column asymmetric layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          {/* Left 4 cols: Synced Child Adventure Progress */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Synced Child Progress
                </span>
                <Link href={orgId ? `/studio?orgId=${orgId}` : "/studio"} className="text-xs font-semibold text-blue-600 hover:underline">
                  Open Code Studio
                </Link>
              </div>

              {isLoadingData ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  Loading family workspace profiles...
                </p>
              ) : filteredWards.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-gray-500">
                    {wards.length === 0
                      ? "No children added to this family workspace yet."
                      : "No child profiles match your search query."}
                  </p>
                  {orgId && wards.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAddChildModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
                    >
                      <IconPlus className="w-4 h-4" />
                      Add First Child
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredWards.map((ward) => (
                    <div
                      key={ward.id}
                      className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold text-gray-900">{ward.name}</span>
                          <span className="text-xs text-gray-500 ml-2">— Code: {ward.studentCode}</span>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-bold">
                          {ward.totalXp.toLocaleString()} XP · {ward.completion}%
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-gray-600">
                        <select
                          value={ward.assignedWorldId}
                          onChange={(e) => handleAssignWardWorld(ward.id, Number(e.target.value))}
                          className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                        >
                          {WORLDS.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.title}
                            </option>
                          ))}
                        </select>
                        <span className="font-bold text-emerald-700 shrink-0">
                          {ward.currentLevel}
                        </span>
                      </div>

                      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${ward.completion}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 3 cols: Isolated Family Leaderboard & Earned Badges */}
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Family Leaderboard
                </span>
                <span className="text-xs font-semibold text-gray-500">
                  {familyLeaderboard.length} {familyLeaderboard.length === 1 ? "Child" : "Children"}
                </span>
              </div>
              {familyLeaderboard.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">
                  Family rankings appear here once children start coding.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {familyLeaderboard.map((child, idx) => (
                    <div
                      key={child.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 border border-gray-100"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-gray-900 truncate">{child.name}</div>
                          <div className="text-[11px] text-gray-500 truncate">{child.currentLevel}</div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-blue-600 shrink-0 ml-2">
                        {child.totalXp.toLocaleString()} XP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <span className="bg-amber-50 text-amber-700 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Earned Badges &amp; Milestones
                </span>
                <Link href={orgId ? `/families/children?orgId=${orgId}` : "/families/children"} className="text-xs font-semibold text-blue-600 hover:underline">
                  Children &amp; Codes
                </Link>
              </div>

              {filteredWards.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  Earned coding and robotics badges will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredWards.map((ward) => (
                    <div
                      key={ward.id}
                      className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-2.5"
                    >
                      <div className="text-xs font-bold text-gray-900">{ward.name}</div>
                      <div className="flex flex-wrap gap-2">
                        {ward.badges.length === 0 ? (
                          <span className="text-xs text-gray-400">Complete Level 1 to earn first badge</span>
                        ) : (
                          ward.badges.map((b, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1"
                            >
                              <IconCheck className="w-3.5 h-3.5" />
                              {b}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {showAddChildModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <form
              onSubmit={handleAddChild}
              className="w-full max-w-md bg-white rounded-3xl p-6 shadow-xl border border-gray-100 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-900">Add Child to {familyName}</h3>
                <button
                  type="button"
                  onClick={() => setShowAddChildModal(false)}
                  className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
                >
                  <IconX className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">Child&apos;s Name</label>
                <input
                  type="text"
                  required
                  value={newChildName}
                  onChange={(e) => setNewChildName(e.target.value)}
                  placeholder="e.g. Tobi Adeleke"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">
                  Email (optional — allows email + code sign-in)
                </label>
                <input
                  type="email"
                  value={newChildEmail}
                  onChange={(e) => setNewChildEmail(e.target.value)}
                  placeholder="child@family.com (optional)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">Starting Coding World</label>
                <select
                  value={newChildWorldId}
                  onChange={(e) => setNewChildWorldId(Number(e.target.value))}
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
                  onClick={() => setShowAddChildModal(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingChild}
                  className="px-5 py-2 rounded-full text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {isSavingChild ? "Saving..." : "Create Child & Code"}
                </button>
              </div>
            </form>
          </div>
        )}
      </MotionRise>
    </PuzzleProDashboardLayout>
  );
}
