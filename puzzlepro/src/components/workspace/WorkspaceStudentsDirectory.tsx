"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getStoredAccessToken, hydrateClientSession, clearClientSession } from "@/lib/auth/clientSession";
import { fetchOrganisations, fetchUsers, fetchSubscriptions, fetchGroups, saveUser, assignWorld, deleteUser, syncTenantStudents, type GroupApiItem } from "@/services/api";
import type { Organisation, PlatformUser } from "@/app/controls/page";
import {
  IconKey,
  IconLayoutDashboard,
  IconSettings,
  IconPlayerPlay,
  IconPlus,
  IconCopy,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconRefresh,
  IconTrash,
  IconEdit,
  IconPrinter,
  IconX,
  IconUsers,
  IconMail,
  IconExternalLink,
} from "@tabler/icons-react";
import { PuzzleProDashboardLayout, DashboardMenuItem } from "@/components/layout/ModernDashboardLayout";
import { MotionRise } from "@/components/ScrollRiseProvider";

interface WorkspaceStudentsDirectoryProps {
  mode: "school" | "family";
}

const WORLDS = [
  { id: 1, title: "World 1: Jungle Logic" },
  { id: 2, title: "World 2: Cyber Canyon" },
  { id: 3, title: "World 3: Deep Sea Rover" },
  { id: 4, title: "World 4: Orbital Station" },
  { id: 5, title: "World 5: Neural Nexus" },
  { id: 6, title: "World 6: Robotics Arena" },
];

function resolveActiveOrgId(mode: "school" | "family"): string {
  if (typeof window === "undefined") return "";
  const urlOrg = new URLSearchParams(window.location.search).get("orgId");
  if (urlOrg) return urlOrg;
  const activeOrg = localStorage.getItem("puzzlepro_active_org_id");
  if (activeOrg) return activeOrg;
  const sessionKey = mode === "family" ? "puzzlepro_family_session" : "puzzlepro_school_session";
  try {
    const raw = localStorage.getItem(sessionKey);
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

function formatCode(code: string): string {
  const clean = (code || "").replace(/-/g, "");
  if (clean.length === 8) return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  return code || "—";
}

export function WorkspaceStudentsDirectory({ mode }: WorkspaceStudentsDirectoryProps) {
  const router = useRouter();
  const isSchool = mode === "school";
  const entityLabel = isSchool ? "Student" : "Child";
  const entityPlural = isSchool ? "Students" : "Children";

  const [authChecked, setAuthChecked] = useState(false);
  const [orgId, setOrgId] = useState("");
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [cohortFilter, setCohortFilter] = useState("ALL");
  const [showAllCodes, setShowAllCodes] = useState(true);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSyncingTenant, setIsSyncingTenant] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [seatLimit, setSeatLimit] = useState<number>(isSchool ? 500 : 5);
  const [groups, setGroups] = useState<GroupApiItem[]>([]);
  const [copiedGroupKey, setCopiedGroupKey] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<PlatformUser | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formGroup, setFormGroup] = useState(isSchool ? "JSS 1 Gold" : "");
  const [formCode, setFormCode] = useState("");
  const [formWorldId, setFormWorldId] = useState<number>(1);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const sessionKey = isSchool ? "puzzlepro_school_session" : "puzzlepro_family_session";
      const localAuthed = Boolean(
        getStoredAccessToken() ||
          localStorage.getItem(sessionKey) ||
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
    const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const visibleGroups = groups.filter((g) => {
    if (!g.code) return false;
    if (!isSchool || cohortFilter === "ALL") return true;
    return (g.name || "").trim().toLowerCase() === cohortFilter.trim().toLowerCase();
  });

  return () => {
      active = false;
    };
  }, [router, isSchool]);

  useEffect(() => {
    if (!authChecked) return;
    let active = true;
    const resolvedOrgId = resolveActiveOrgId(mode);
    setOrgId(resolvedOrgId);
    if (!resolvedOrgId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    Promise.all([fetchOrganisations(undefined, resolvedOrgId), fetchUsers(resolvedOrgId), fetchSubscriptions(), fetchGroups(resolvedOrgId)])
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
        if (active) setIsLoading(false);
      });

    const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const visibleGroups = groups.filter((g) => {
    if (!g.code) return false;
    if (!isSchool || cohortFilter === "ALL") return true;
    return (g.name || "").trim().toLowerCase() === cohortFilter.trim().toLowerCase();
  });

  return () => {
      active = false;
    };
  }, [authChecked, mode]);

  const handleLogout = async () => {
    await clearClientSession();
    localStorage.removeItem("puzzlepro_school_session");
    localStorage.removeItem("puzzlepro_family_session");
    localStorage.removeItem("puzzlepro_admin_session");
    sessionStorage.removeItem("puzzlepro_student_user");
    router.replace("/controls");
  };

  const cohorts = useMemo(() => {
    const set = new Set<string>();
    for (const u of users) {
      if (u.groupName) set.add(u.groupName);
    }
    return Array.from(set);
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (isSchool && cohortFilter !== "ALL" && u.groupName !== cohortFilter) return false;
      if (!q) return true;
      const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const visibleGroups = groups.filter((g) => {
    if (!g.code) return false;
    if (!isSchool || cohortFilter === "ALL") return true;
    return (g.name || "").trim().toLowerCase() === cohortFilter.trim().toLowerCase();
  });

  return (
        u.name.toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.groupName || "").toLowerCase().includes(q) ||
        (u.studentCode || "").toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, cohortFilter, isSchool]);

  if (!authChecked) {
    const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const visibleGroups = groups.filter((g) => {
    if (!g.code) return false;
    if (!isSchool || cohortFilter === "ALL") return true;
    return (g.name || "").trim().toLowerCase() === cohortFilter.trim().toLowerCase();
  });

  return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Redirecting to login...
      </div>
    );
  }

  const orgDisplayName = organisation?.name || (isSchool ? "School Workspace" : "Family Workspace");
  const dashboardHref = isSchool
    ? orgId ? `/schools?orgId=${orgId}` : "/schools"
    : orgId ? `/families?orgId=${orgId}` : "/families";
  const directoryHref = isSchool
    ? orgId ? `/schools/students?orgId=${orgId}` : "/schools/students"
    : orgId ? `/families/children?orgId=${orgId}` : "/families/children";
  const studioHref = orgId ? `/studio?orgId=${orgId}` : "/studio";

  const menuItems: DashboardMenuItem[] = [
    {
      key: isSchool ? "schools" : "families",
      label: "Dashboard",
      icon: <IconLayoutDashboard className="w-6 h-6" />,
      href: dashboardHref,
    },
    {
      key: "codes",
      label: isSchool ? "Students & Codes" : "Children & Codes",
      icon: <IconKey className="w-6 h-6" />,
      href: directoryHref,
    },
    {
      key: "settings",
      label: "Settings & Billing",
      icon: <IconSettings className="w-6 h-6" />,
      href: isSchool
        ? orgId ? `/schools/settings?orgId=${orgId}` : "/schools/settings"
        : orgId ? `/families/settings?orgId=${orgId}` : "/families/settings",
    },
  ];

  const openAddModal = () => {
    if (seatLimit > 0 && users.length >= seatLimit) {
      const settingsPath = isSchool ? "/schools/settings" : "/families/settings";
      setSyncNotice(
        `Seat limit reached (${users.length}/${seatLimit}). Upgrade your plan in ${settingsPath} to add more ${isSchool ? "students" : "children"}.`
      );
      return;
    }
    setEditingUser(null);
    setFormName("");
    setFormEmail("");
    setFormGroup(isSchool ? cohorts[0] || "JSS 1 Gold" : orgDisplayName);
    setFormCode(generateStudentCode());
    setFormWorldId(1);
    setShowModal(true);
  };

  const openEditModal = (user: PlatformUser) => {
    setEditingUser(user);
    setFormName(user.name);
    setFormEmail(user.email || "");
    setFormGroup(user.groupName || (isSchool ? "Default Cohort" : orgDisplayName));
    setFormCode(user.studentCode || generateStudentCode());
    setFormWorldId(user.assignedWorldId || 1);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !orgId) return;
    setIsSaving(true);
    try {
      const saved = await saveUser({
        id: editingUser?.id,
        name: formName.trim(),
        email: formEmail.trim().toLowerCase(),
        studentCode: formCode.trim() || generateStudentCode(),
        role: "student",
        organisationId: orgId,
        organisationName: orgDisplayName,
        groupName: isSchool ? formGroup.trim() || "Default Cohort" : orgDisplayName,
        assignedWorldId: formWorldId,
      });
      if (saved) {
        setUsers((prev) => {
          if (editingUser) {
            return prev.map((u) => (u.id === editingUser.id ? { ...u, ...saved } : u));
          }
          return [...prev, saved];
        });
        setShowModal(false);
        fetchGroups(orgId).then((refreshed) => setGroups(refreshed || []));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerateCode = async (user: PlatformUser) => {
    const nextCode = generateStudentCode();
    const updated = await saveUser({
      ...user,
      studentCode: nextCode,
    });
    if (updated) {
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, studentCode: updated.studentCode || nextCode } : u)));
    }
  };

  const handleWorldChange = async (userId: string, worldId: number) => {
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, assignedWorldId: worldId } : u)));
    await assignWorld(userId, worldId);
  };

  const handleDelete = async (user: PlatformUser) => {
    if (!window.confirm(`Remove ${user.name} from ${orgDisplayName}?`)) return;
    const ok = await deleteUser(user.id);
    if (ok) {
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
    }
  };

  const handleCopy = (userId: string, code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedId(userId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSyncTenant = async () => {
    if (!orgId) return;
    setIsSyncingTenant(true);
    setSyncNotice(null);
    try {
      const res = await syncTenantStudents(orgId);
      const [refreshed, refreshedGroups] = await Promise.all([fetchUsers(orgId), fetchGroups(orgId)]);
      setUsers(refreshed || []);
      setGroups(refreshedGroups || []);
      if (res.success) {
        setSyncNotice(
          res.provisioned > 0
            ? `Provisioned ${res.provisioned} new access ${res.provisioned === 1 ? "code" : "codes"} for ${orgDisplayName}.`
            : `All ${entityPlural.toLowerCase()} in ${orgDisplayName} already have active codes.`
        );
      }
    } finally {
      setIsSyncingTenant(false);
    }
  };

  const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const visibleGroups = groups.filter((g) => {
    if (!g.code) return false;
    if (!isSchool || cohortFilter === "ALL") return true;
    return (g.name || "").trim().toLowerCase() === cohortFilter.trim().toLowerCase();
  });

  return (
    <PuzzleProDashboardLayout
      portalName={isSchool ? "School" : "Guardian"}
      portalSubtitle={orgDisplayName}
      userName={isSchool ? "School Coordinator" : orgDisplayName}
      userEmail={`${users.length} ${users.length === 1 ? entityLabel : entityPlural}`}
      userAvatar={isSchool ? "/images/character2.jpg" : "/images/character5.jpg"}
      orgId={orgId}
      menuItems={menuItems}
      activeMenuKey="codes"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder={`Search ${entityPlural.toLowerCase()}, emails, or 8-digit access codes...`}
      onLogout={handleLogout}
    >
      <MotionRise>
        <div className="print:hidden">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
                {entityPlural} &amp; Access Codes
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {orgDisplayName} • {users.length} {users.length === 1 ? entityLabel.toLowerCase() : entityPlural.toLowerCase()} (sign in with 8-digit code or optional email)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowAllCodes((v) => !v)}
                className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold px-4 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {showAllCodes ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                {showAllCodes ? "Hide Codes" : "Show Codes"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={filteredUsers.length === 0}
                className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold px-4 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <IconPrinter className="w-4 h-4 text-blue-600" />
                Print Login Cards
              </button>
              {orgId && (
                <button
                  type="button"
                  onClick={handleSyncTenant}
                  disabled={isSyncingTenant}
                  className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold px-4 py-2.5 rounded-full shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <IconRefresh className={`w-4 h-4 text-emerald-600 ${isSyncingTenant ? "animate-spin" : ""}`} />
                  {isSyncingTenant ? "Syncing..." : `Sync Tenant ${entityPlural}`}
                </button>
              )}
              {orgId && (
                <button
                  type="button"
                  onClick={openAddModal}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-5 py-2.5 rounded-full shadow-sm shadow-blue-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <IconPlus className="w-4 h-4" />
                  Add {entityLabel}
                </button>
              )}
            </div>
          </div>

          {syncNotice && (
            <div className="mb-4 px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
              <span>{syncNotice}</span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
              >
                <IconX className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {visibleGroups.length > 0 && (
            <div className="mb-5 bg-white rounded-[1.5rem] p-4 md:p-5 shadow-sm border border-blue-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <IconKey className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    {isSchool ? "6-Digit Class Group Codes (/codes)" : "6-Digit Family Group Code (/codes)"}
                  </span>
                </div>
                <span className="text-xs text-gray-500">
                  Use on <span className="font-semibold text-gray-700">/codes</span> to look up 8-digit studio login codes
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {visibleGroups.map((g) => {
                  const code = g.code || "";
                  const codeKey = `dir-code-${g.id}`;
                  const linkKey = `dir-link-${g.id}`;
                  return (
                    <div
                      key={g.id}
                      className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      {isSchool && (
                        <span className="text-xs font-semibold text-gray-700">{g.name}:</span>
                      )}
                      <span className="font-mono text-sm font-bold tracking-widest text-blue-700">
                        {code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyGroupText(codeKey, code)}
                        className="text-xs font-semibold text-gray-700 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                      >
                        {copiedGroupKey === codeKey ? (
                          <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <IconCopy className="w-3.5 h-3.5" />
                        )}
                        {copiedGroupKey === codeKey ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyGroupText(
                            linkKey,
                            `${typeof window !== "undefined" ? window.location.origin : "https://games.resultspro.ng"}/codes?code=${encodeURIComponent(code)}`
                          )
                        }
                        className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {copiedGroupKey === linkKey ? "Link Copied" : "Copy Link"}
                      </button>
                      <Link
                        href={`/codes?code=${encodeURIComponent(code)}`}
                        className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-0.5"
                      >
                        Open
                        <IconExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white rounded-[1.5rem] p-6 md:p-8 shadow-sm border border-gray-100">
            {isSchool && cohorts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mb-5">
                {["ALL", ...cohorts].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCohortFilter(c)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      cohortFilter === c
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {c === "ALL" ? "All Cohorts" : c}
                  </button>
                ))}
              </div>
            )}

            {isLoading ? (
              <p className="text-sm text-gray-500 py-10 text-center">
                Loading {entityPlural.toLowerCase()} and access codes...
              </p>
            ) : filteredUsers.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                  <IconUsers className="w-6 h-6" />
                </div>
                <p className="text-sm text-gray-500">
                  {users.length === 0
                    ? `No ${entityPlural.toLowerCase()} added to ${orgDisplayName} yet.`
                    : `No ${entityPlural.toLowerCase()} match your search or cohort filter.`}
                </p>
                {orgId && users.length === 0 && (
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
                  >
                    <IconPlus className="w-4 h-4" />
                    Add First {entityLabel}
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                      <th className="py-3 pr-4">{entityLabel}</th>
                      <th className="py-3 px-3">Optional Email</th>
                      <th className="py-3 px-3">8-Digit Access Code</th>
                      <th className="py-3 px-3">Assigned World</th>
                      <th className="py-3 px-3">XP</th>
                      <th className="py-3 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {filteredUsers.map((user) => {
                      const isVisible = showAllCodes || Boolean(revealedIds[user.id]);
                      const handleCopyGroupText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedGroupKey(key);
    setTimeout(() => setCopiedGroupKey(null), 2000);
  };

  const visibleGroups = groups.filter((g) => {
    if (!g.code) return false;
    if (!isSchool || cohortFilter === "ALL") return true;
    return (g.name || "").trim().toLowerCase() === cohortFilter.trim().toLowerCase();
  });

  return (
                        <tr key={user.id} className="hover:bg-gray-50/70 transition-colors">
                          <td className="py-3.5 pr-4">
                            <div className="font-bold text-gray-900">{user.name}</div>
                            {isSchool && (
                              <div className="text-xs text-gray-500">{user.groupName || "Default Cohort"}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-3">
                            {user.email ? (
                              <span className="inline-flex items-center gap-1.5 text-xs text-gray-700">
                                <IconMail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                {user.email}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">Code-only</span>
                            )}
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1">
                              <span className="font-mono text-xs font-bold tracking-wider text-slate-800">
                                {isVisible ? formatCode(user.studentCode) : "••••-••••"}
                              </span>
                              <button
                                type="button"
                                title={isVisible ? "Hide code" : "Reveal code"}
                                onClick={() =>
                                  setRevealedIds((prev) => ({ ...prev, [user.id]: !prev[user.id] }))
                                }
                                className="p-1 text-gray-500 hover:text-gray-800 cursor-pointer"
                              >
                                {isVisible ? <IconEyeOff className="w-3.5 h-3.5" /> : <IconEye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                title="Copy access code"
                                onClick={() => handleCopy(user.id, user.studentCode)}
                                className="p-1 text-blue-600 hover:text-blue-800 cursor-pointer"
                              >
                                {copiedId === user.id ? (
                                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <IconCopy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Regenerate access code"
                                onClick={() => handleRegenerateCode(user)}
                                className="p-1 text-amber-600 hover:text-amber-800 cursor-pointer"
                              >
                                <IconRefresh className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <select
                              value={user.assignedWorldId || 1}
                              onChange={(e) => handleWorldChange(user.id, Number(e.target.value))}
                              className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                            >
                              {WORLDS.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.title}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                              {(user.totalXP || 0).toLocaleString()} XP
                            </span>
                          </td>
                          <td className="py-3.5 pl-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title={`Edit ${entityLabel}`}
                                onClick={() => openEditModal(user)}
                                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 cursor-pointer"
                              >
                                <IconEdit className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title={`Delete ${entityLabel}`}
                                onClick={() => handleDelete(user)}
                                className="p-1.5 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              >
                                <IconTrash className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Printable Login Cards */}
        <div className="hidden print:block p-4 space-y-4">
          {visibleGroups[0]?.code && (
            <div className="border border-gray-300 rounded-xl p-3 text-xs text-gray-700">
              <span className="font-bold">{orgDisplayName}</span> — 6-Digit Group Code{visibleGroups.length > 1 ? "s" : ""}:{" "}
              <span className="font-mono font-bold">
                {visibleGroups.map((g) => (isSchool ? `${g.name}: ${g.code}` : g.code)).join(" · ")}
              </span>{" "}
              (Look up at /codes)
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
          {filteredUsers.map((user) => (
            <div
              key={user.id}
              className="border-2 border-dashed border-gray-400 rounded-xl p-4 space-y-1.5 break-inside-avoid"
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {orgDisplayName}
              </div>
              <div className="text-lg font-bold text-gray-900">{user.name}</div>
              {isSchool && user.groupName && (
                <div className="text-xs text-gray-600">Cohort: {user.groupName}</div>
              )}
              {user.email && (
                <div className="text-xs text-gray-600">Email: {user.email}</div>
              )}
              <div className="pt-1">
                <span className="text-xs text-gray-500">8-Digit Access Code: </span>
                <span className="font-mono text-base font-bold text-gray-900">
                  {formatCode(user.studentCode)}
                </span>
              </div>
              <div className="text-[11px] text-gray-500 pt-1">
                Sign in at PuzzlePRO (/controls or /studio)
              </div>
            </div>
          ))}
          </div>
        </div>

        {/* Add / Edit Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 print:hidden">
            <form
              onSubmit={handleSave}
              className="w-full max-w-md bg-white rounded-3xl p-6 shadow-xl border border-gray-100 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-900">
                  {editingUser ? `Edit ${entityLabel}` : `Add ${entityLabel} to ${orgDisplayName}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
                >
                  <IconX className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">{entityLabel} Full Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={isSchool ? "e.g. Chidinma Okafor" : "e.g. Tobi Adeleke"}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">
                  Email (optional — allows email + code sign-in)
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="student@school.edu (optional)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              {isSchool && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-600">Class Cohort</label>
                  <input
                    type="text"
                    required
                    value={formGroup}
                    onChange={(e) => setFormGroup(e.target.value)}
                    placeholder="e.g. JSS 1 Gold"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">8-Digit Access Code</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-200 font-mono text-sm focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setFormCode(generateStudentCode())}
                    className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center gap-1"
                  >
                    <IconRefresh className="w-3.5 h-3.5" />
                    New
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-600">Assigned World</label>
                <select
                  value={formWorldId}
                  onChange={(e) => setFormWorldId(Number(e.target.value))}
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
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-full text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? "Saving..." : editingUser ? "Save Changes" : `Create ${entityLabel}`}
                </button>
              </div>
            </form>
          </div>
        )}
      </MotionRise>
    </PuzzleProDashboardLayout>
  );
}
