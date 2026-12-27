'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UsersIcon,
  AcademicCapIcon,
  BuildingOffice2Icon,
  PlusIcon,
  MagnifyingGlassIcon,
  ClipboardDocumentIcon,
  CheckIcon,
  GlobeAltIcon,
  PencilSquareIcon,
  TrashIcon,
  ArrowPathIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import type { Tenant } from '@/components/TenantProvider';

const PLAYER_SERVICE_URL = `${(
  process.env.NEXT_PUBLIC_USERS_API ||
  'https://resultspro-service-users.vercel.app'
).replace(/\/+$/, '')}/api/v1`;

function getAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  if (typeof window === 'undefined') return extra;
  const token =
    localStorage.getItem('accessToken') ||
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    '';
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

export interface SchoolStudent {
  id: string;
  name: string;
  avatar: string;
  studentCode: string;
  groupName: string;
  centreId: number;
  centreName: string;
  assignedWorldId: number;
  totalXP: number;
}

export interface SchoolGroup {
  id: number;
  name: string;
  centreId: number;
  centreName: string;
  studentCount: number;
}

export interface SchoolCentre {
  id: number;
  name: string;
  location: string;
  code: string;
}

const WORLD_OPTIONS = [
  { id: 1, label: 'World 1: Pipe Beginnings' },
  { id: 2, label: 'World 2: Code Jungle' },
  { id: 3, label: 'World 3: Web Kingdom' },
  { id: 4, label: 'World 4: JS Galaxy' },
  { id: 5, label: 'World 5: Python Temple' },
];

const AVATARS = Array.from(
  { length: 20 },
  (_, i) => `/avatars/character${i + 1}.jpg`
);

function resolveOrgId(tenant?: Tenant | null, tenantId?: string): string {
  if (tenant?.settings) {
    try {
      const parsed = JSON.parse(tenant.settings);
      if (parsed?.puzzlepro_org_id) return String(parsed.puzzlepro_org_id);
    } catch {
      // ignore invalid JSON settings
    }
  }
  return tenant?.id || tenantId || 'org_4687';
}

function generate8DigitCode(): string {
  return Math.floor(10000000 + Math.random() * 90000000).toString();
}

function avatarForKey(rawAvatar?: string, key?: string | number): string {
  if (rawAvatar && (rawAvatar.startsWith('http') || rawAvatar.startsWith('/'))) {
    return rawAvatar;
  }
  const str = String(key ?? '0');
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATARS[hash % AVATARS.length];
}

interface PuzzlePROStudentManagerProps {
  tenantId?: string;
  tenant?: Tenant | null;
}

export default function PuzzlePROStudentManager({
  tenantId,
  tenant,
}: PuzzlePROStudentManagerProps) {
  const activeOrgId = useMemo(() => resolveOrgId(tenant, tenantId), [tenant, tenantId]);
  const [schoolName, setSchoolName] = useState<string>(tenant?.name || 'School Campus');

  const [activeTab, setActiveTab] = useState<'students' | 'groups' | 'centres'>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCentreFilter, setSelectedCentreFilter] = useState<string>('ALL');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('ALL');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Bulk Selection
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [bulkWorldId, setBulkWorldId] = useState<number>(1);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Data State
  const [centres, setCentres] = useState<SchoolCentre[]>([]);
  const [groups, setGroups] = useState<SchoolGroup[]>([]);
  const [students, setStudents] = useState<SchoolStudent[]>([]);

  // Student Modal
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<SchoolStudent | null>(null);
  const [studentForm, setStudentForm] = useState({
    name: '',
    studentCode: '',
    groupName: '',
    assignedWorldId: 1,
  });

  // Group Modal
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<SchoolGroup | null>(null);
  const [groupForm, setGroupForm] = useState({ name: '', centreId: 0 });

  // Centre Modal
  const [isCentreModalOpen, setIsCentreModalOpen] = useState(false);
  const [editingCentre, setEditingCentre] = useState<SchoolCentre | null>(null);
  const [centreForm, setCentreForm] = useState({ name: '', location: '', code: '' });

  useEffect(() => {
    if (tenant?.name) setSchoolName(tenant.name);
  }, [tenant?.name]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCentreFilter, selectedGroupFilter]);

  const copyCode = (id: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  const loadDatabaseData = useCallback(async () => {
    setLoading(true);
    try {
      const [orgRes, centresRes, groupsRes, usersRes] = await Promise.all([
        fetch(`${PLAYER_SERVICE_URL}/organisations`).catch(() => null),
        fetch(`${PLAYER_SERVICE_URL}/centres?orgId=${encodeURIComponent(activeOrgId)}`).catch(() => null),
        fetch(`${PLAYER_SERVICE_URL}/groups?orgId=${encodeURIComponent(activeOrgId)}`).catch(() => null),
        fetch(`${PLAYER_SERVICE_URL}/users?orgId=${encodeURIComponent(activeOrgId)}`).catch(() => null),
      ]);

      if (orgRes?.ok) {
        const orgData = await orgRes.json();
        if (orgData?.success && Array.isArray(orgData.organisations)) {
          const matchingOrg = orgData.organisations.find((o: any) => o.id === activeOrgId);
          if (matchingOrg?.name && !tenant?.name) {
            setSchoolName(matchingOrg.name);
          }
        }
      }

      let loadedCentres: SchoolCentre[] = [];
      if (centresRes?.ok) {
        const centresData = await centresRes.json();
        const rawCentres = Array.isArray(centresData)
          ? centresData
          : Array.isArray(centresData?.centres)
            ? centresData.centres
            : [];
        loadedCentres = rawCentres.map((c: any) => ({
          id: Number(c.id),
          name: c.name || 'Main Campus',
          location: c.location || '',
          code: c.code || '',
        }));
        setCentres(loadedCentres);
      }

      if (groupsRes?.ok) {
        const groupsData = await groupsRes.json();
        const rawGroups = Array.isArray(groupsData) ? groupsData : groupsData?.groups || [];
        const mappedGroups: SchoolGroup[] = rawGroups.map((g: any) => {
          const cId = Number(g.centre_id ?? g.centreId ?? loadedCentres[0]?.id ?? 0);
          const matchedCentre = loadedCentres.find((c) => c.id === cId);
          return {
            id: Number(g.id),
            name: g.name,
            centreId: cId,
            centreName: g.centre_name || g.centreName || matchedCentre?.name || 'Main Campus',
            studentCount: Number(g.student_count ?? g.studentCount ?? 0),
          };
        });
        setGroups(mappedGroups);
      }

      if (usersRes?.ok) {
        const usersData = await usersRes.json();
        const rawUsers = Array.isArray(usersData?.users)
          ? usersData.users
          : Array.isArray(usersData)
            ? usersData
            : [];
        const mappedStudents: SchoolStudent[] = rawUsers
          .filter((u: any) => !u.role || String(u.role).toLowerCase() === 'student')
          .map((u: any) => {
            const group = u.group_name || u.groupName || 'Unassigned';
            const cId = Number(u.centre_id ?? u.centreId ?? loadedCentres[0]?.id ?? 0);
            const matchedCentre = loadedCentres.find((c) => c.id === cId);
            return {
              id: String(u.id),
              name: u.username || u.name || 'Student',
              avatar: avatarForKey(u.avatar || u.photo, u.id || u.username || u.name),
              studentCode: u.access_code || u.studentCode || u.accessCode || '--------',
              groupName: group,
              centreId: cId,
              centreName: u.centre_name || u.centreName || matchedCentre?.name || 'Main Campus',
              assignedWorldId: Number(u.assigned_world_id || u.assignedWorldId || 1),
              totalXP: Number(u.total_xp || u.totalXP || 0),
            };
          });
        setStudents(mappedStudents);
      }
    } catch (err) {
      console.warn('Error fetching live player service data:', err);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, tenant?.name]);

  useEffect(() => {
    loadDatabaseData();
  }, [loadDatabaseData]);

  // Filtered & paginated students
  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.studentCode.includes(searchQuery) ||
        s.groupName.toLowerCase().includes(q);
      const matchesGroup = selectedGroupFilter === 'ALL' || s.groupName === selectedGroupFilter;
      const matchesCentre =
        selectedCentreFilter === 'ALL' ||
        s.centreId.toString() === selectedCentreFilter ||
        s.centreName === selectedCentreFilter;
      return matchesSearch && matchesGroup && matchesCentre;
    });
  }, [students, searchQuery, selectedGroupFilter, selectedCentreFilter]);

  const totalPages = Math.ceil(filteredStudents.length / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredStudents.length);
  const paginatedStudents = filteredStudents.slice(startIndex, endIndex);

  // Handlers
  const handleAssignWorld = async (id: string, worldId: number) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, assignedWorldId: worldId } : s)));
    try {
      await fetch(`${PLAYER_SERVICE_URL}/users/assign-world`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ id, worldId }),
      });
    } catch (err) {
      console.error('Error assigning world:', err);
    }
  };

  const toggleSelectAllStudents = () => {
    if (selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredStudents.map((s) => s.id));
    }
  };

  const toggleSelectStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAssignWorld = async () => {
    if (selectedStudentIds.length === 0) return;
    setActionLoading(true);
    try {
      for (const id of selectedStudentIds) {
        await handleAssignWorld(id, bulkWorldId);
      }
      alert(`Assigned ${selectedStudentIds.length} students to World ${bulkWorldId}.`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkDeleteStudents = async () => {
    if (selectedStudentIds.length === 0) return;
    if (!confirm(`Delete ${selectedStudentIds.length} selected student records?`)) return;
    setActionLoading(true);
    try {
      for (const id of selectedStudentIds) {
        await fetch(`${PLAYER_SERVICE_URL}/users?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: getAuthHeaders(),
        });
      }
      setSelectedStudentIds([]);
      await loadDatabaseData();
    } catch (err) {
      console.error('Error in bulk delete:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkCopyCodes = () => {
    const selected = students.filter((s) => selectedStudentIds.includes(s.id));
    const codesText = selected.map((s) => `${s.name}: ${s.studentCode}`).join('\n');
    navigator.clipboard.writeText(codesText);
    alert(`Copied ${selected.length} access codes to clipboard.`);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim()) return;
    setActionLoading(true);
    const finalCode = studentForm.studentCode.trim() || generate8DigitCode();

    try {
      await fetch(`${PLAYER_SERVICE_URL}/users`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          id: editingStudent ? editingStudent.id : undefined,
          username: studentForm.name.trim(),
          name: studentForm.name.trim(),
          avatar: editingStudent?.avatar || AVATARS[Math.floor(Math.random() * AVATARS.length)],
          accessCode: finalCode,
          studentCode: finalCode,
          role: 'student',
          organisationId: activeOrgId,
          organisation_id: activeOrgId,
          groupName: studentForm.groupName,
          group_name: studentForm.groupName,
          assignedWorldId: studentForm.assignedWorldId,
        }),
      });
      await loadDatabaseData();
    } catch (err) {
      console.error('Error saving student:', err);
    } finally {
      setActionLoading(false);
      setIsStudentModalOpen(false);
      setEditingStudent(null);
      setStudentForm({ name: '', studentCode: '', groupName: groups[0]?.name || '', assignedWorldId: 1 });
    }
  };

  const handleDeleteStudent = async (id: string) => {
    if (!confirm('Delete this student record from PuzzlePRO?')) return;
    setActionLoading(true);
    try {
      await fetch(`${PLAYER_SERVICE_URL}/users?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      await loadDatabaseData();
    } catch (err) {
      console.error('Error deleting student:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupForm.name.trim()) return;
    setActionLoading(true);
    const targetCentre = centres.find((c) => c.id === groupForm.centreId);

    try {
      await fetch(`${PLAYER_SERVICE_URL}/groups`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          id: editingGroup ? editingGroup.id : 0,
          organisationId: activeOrgId,
          organisation_id: activeOrgId,
          centreId: groupForm.centreId,
          centre_id: groupForm.centreId,
          centreName: targetCentre?.name || 'Main Campus',
          name: groupForm.name.trim(),
        }),
      });
      await loadDatabaseData();
    } catch (err) {
      console.error('Error saving group:', err);
    } finally {
      setActionLoading(false);
      setIsGroupModalOpen(false);
      setEditingGroup(null);
      setGroupForm({ name: '', centreId: centres[0]?.id || 0 });
    }
  };

  const handleDeleteGroup = async (id: number) => {
    if (!confirm('Delete this class group?')) return;
    setGroups((prev) => prev.filter((g) => g.id !== id));
    try {
      await fetch(`${PLAYER_SERVICE_URL}/groups?id=${id}`, { method: 'DELETE', headers: getAuthHeaders() });
      await fetch(`${PLAYER_SERVICE_URL}/groups/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    } catch {
      // ignore backend endpoint differences
    }
  };

  const handleSaveCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!centreForm.name.trim()) return;
    setActionLoading(true);
    try {
      await fetch(`${PLAYER_SERVICE_URL}/centres`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          id: editingCentre ? editingCentre.id : 0,
          organisationId: activeOrgId,
          organisation_id: activeOrgId,
          name: centreForm.name.trim(),
          location: centreForm.location.trim() || tenant?.full_address || 'Campus Location',
          code: centreForm.code.trim() || centreForm.name.toLowerCase().replace(/\s+/g, '-'),
        }),
      });
      await loadDatabaseData();
    } catch (err) {
      console.error('Error saving centre:', err);
    } finally {
      setActionLoading(false);
      setIsCentreModalOpen(false);
      setEditingCentre(null);
      setCentreForm({ name: '', location: '', code: '' });
    }
  };

  const handleDeleteCentre = (id: number) => {
    if (!confirm('Delete this campus location?')) return;
    setCentres((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <MotionRise className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mt-2">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            {schoolName} — Student &amp; Cohort Roster
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Manage PuzzlePRO student access codes, assigned coding worlds, class groups, and campus centres.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadDatabaseData}
            disabled={loading}
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold px-4 py-2.5 rounded-full shadow-xs transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Sync Roster
          </button>
          <button
            onClick={() => {
              setEditingStudent(null);
              setStudentForm({
                name: '',
                studentCode: generate8DigitCode(),
                groupName: groups[0]?.name || '',
                assignedWorldId: 1,
              });
              setIsStudentModalOpen(true);
            }}
            className="bg-[#f59e0b] hover:bg-[#d97706] text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            Add Student
          </button>
        </div>
      </MotionRise>

      {/* KPI Cards */}
      <MotionStagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <MotionRise className="bg-gradient-to-br from-[#f59e0b] to-[#ea580c] rounded-[1.5rem] p-6 shadow-sm shadow-amber-500/10 flex flex-col justify-between relative overflow-hidden">
          <div className="flex justify-between items-start z-10">
            <h3 className="text-base font-medium text-white/95">Enrolled Students</h3>
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-6 z-10">
            <div className="text-4xl font-semibold tracking-tight text-white">{students.length}</div>
            <p className="text-xs text-white/85 mt-1">Active PuzzlePRO accounts</p>
          </div>
        </MotionRise>

        <MotionRise className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Classes &amp; Groups</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400">
              <AcademicCapIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-6">
            <div className="text-4xl font-semibold tracking-tight text-gray-900">{groups.length}</div>
            <p className="text-xs text-gray-500 mt-1">Active class cohorts</p>
          </div>
        </MotionRise>

        <MotionRise className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Campus Centres</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400">
              <BuildingOffice2Icon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-6">
            <div className="text-4xl font-semibold tracking-tight text-gray-900">{centres.length}</div>
            <p className="text-xs text-gray-500 mt-1">Configured locations</p>
          </div>
        </MotionRise>

        <MotionRise className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <h3 className="text-base font-medium text-gray-900">Learning Worlds</h3>
            <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400">
              <GlobeAltIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-6">
            <div className="text-4xl font-semibold tracking-tight text-gray-900">{WORLD_OPTIONS.length}</div>
            <p className="text-xs text-gray-500 mt-1">Assignable adventure tracks</p>
          </div>
        </MotionRise>
      </MotionStagger>

      {/* Sub-navigation & Search */}
      <div className="bg-white rounded-[1.5rem] p-3 px-5 shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'students' as const, label: `Student Roster (${students.length})`, icon: UsersIcon },
            { id: 'groups' as const, label: `Classes & Groups (${groups.length})`, icon: AcademicCapIcon },
            { id: 'centres' as const, label: `Campus Centres (${centres.length})`, icon: BuildingOffice2Icon },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search student or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 w-full md:w-64"
          />
        </div>
      </div>

      {/* Bulk Actions Toolbar */}
      {activeTab === 'students' && selectedStudentIds.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-[1.5rem] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-600 text-white text-xs font-semibold">
              <UsersIcon className="w-3.5 h-3.5" />
              {selectedStudentIds.length} Selected
            </span>
            <button
              onClick={() => setSelectedStudentIds([])}
              className="text-xs font-medium text-amber-800 hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkWorldId}
              onChange={(e) => setBulkWorldId(parseInt(e.target.value, 10))}
              className="h-8 rounded-lg border border-amber-200 bg-white px-2.5 text-xs text-gray-800"
            >
              {WORLD_OPTIONS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
            <button
              onClick={handleBulkAssignWorld}
              disabled={actionLoading}
              className="h-8 px-3 rounded-lg bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <GlobeAltIcon className="w-3.5 h-3.5" /> Assign World
            </button>
            <button
              onClick={handleBulkCopyCodes}
              className="h-8 px-3 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardDocumentIcon className="w-3.5 h-3.5" /> Copy Codes
            </button>
            <button
              onClick={handleBulkDeleteStudents}
              disabled={actionLoading}
              className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <TrashIcon className="w-3.5 h-3.5" /> Delete ({selectedStudentIds.length})
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: STUDENTS */}
      {activeTab === 'students' && (
        <div className="bg-white rounded-[1.5rem] shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-gray-900">Student Accounts &amp; World Assignments</h3>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={selectedCentreFilter}
                onChange={(e) => setSelectedCentreFilter(e.target.value)}
                className="h-9 rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-700"
              >
                <option value="ALL">All Campuses ({centres.length})</option>
                {centres.map((c) => (
                  <option key={c.id} value={c.id.toString()}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedGroupFilter}
                onChange={(e) => setSelectedGroupFilter(e.target.value)}
                className="h-9 rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-700"
              >
                <option value="ALL">All Classes ({groups.length})</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="px-4 py-3.5 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={filteredStudents.length > 0 && selectedStudentIds.length === filteredStudents.length}
                      onChange={toggleSelectAllStudents}
                      className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3.5">Student</th>
                  <th className="px-4 py-3.5">8-Digit Code</th>
                  <th className="px-4 py-3.5">Class Group</th>
                  <th className="px-4 py-3.5">Assigned World</th>
                  <th className="px-4 py-3.5">XP</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                      <ArrowPathIcon className="w-5 h-5 animate-spin mx-auto mb-2 text-amber-500" />
                      Loading student roster...
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                      No students found for this school. Click &ldquo;Add Student&rdquo; to enroll one.
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((st) => {
                    const isSelected = selectedStudentIds.includes(st.id);
                    return (
                      <tr
                        key={st.id}
                        className={`hover:bg-gray-50/80 transition-colors ${isSelected ? 'bg-amber-50/50' : ''}`}
                      >
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectStudent(st.id)}
                            className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={st.avatar}
                              alt={st.name}
                              className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                            />
                            <span className="font-semibold text-gray-900">{st.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md text-xs">
                              {st.studentCode}
                            </span>
                            <button
                              onClick={() => copyCode(st.id, st.studentCode)}
                              className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                              title="Copy 8-Digit Code"
                            >
                              {copiedCodeId === st.id ? (
                                <CheckIcon className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <ClipboardDocumentIcon className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-gray-700 font-medium text-xs">{st.groupName}</td>
                        <td className="px-4 py-3.5">
                          <select
                            value={st.assignedWorldId}
                            onChange={(e) => handleAssignWorld(st.id, parseInt(e.target.value, 10))}
                            className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-800"
                          >
                            {WORLD_OPTIONS.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-xs text-amber-600">
                          {st.totalXP.toLocaleString()} XP
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingStudent(st);
                                setStudentForm({
                                  name: st.name,
                                  studentCode: st.studentCode,
                                  groupName: st.groupName,
                                  assignedWorldId: st.assignedWorldId,
                                });
                                setIsStudentModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                              title="Edit Student"
                            >
                              <PencilSquareIcon className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(st.id)}
                              className="p-1.5 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              title="Delete Student"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {filteredStudents.length > 0 && (
            <div className="px-5 py-3.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600 bg-gray-50/50">
              <div className="flex items-center gap-3">
                <span>
                  Showing <strong>{startIndex + 1}</strong>–<strong>{endIndex}</strong> of{' '}
                  <strong>{filteredStudents.length}</strong> students
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(parseInt(e.target.value, 10));
                    setCurrentPage(1);
                  }}
                  className="h-7 rounded-lg border border-gray-200 bg-white px-2 text-xs"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-lg border border-gray-200 bg-white disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="px-2 font-semibold">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 rounded-lg border border-gray-200 bg-white disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GROUPS */}
      {activeTab === 'groups' && (
        <div className="bg-white rounded-[1.5rem] shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-gray-900">Classes &amp; Roster Groups ({groups.length})</h3>
              <p className="text-xs text-gray-500 mt-0.5">Organize coding cohorts tied to campus locations</p>
            </div>
            <button
              onClick={() => {
                setEditingGroup(null);
                setGroupForm({ name: '', centreId: centres[0]?.id || 0 });
                setIsGroupModalOpen(true);
              }}
              className="bg-[#f59e0b] hover:bg-[#d97706] text-white text-xs font-semibold px-4 py-2 rounded-full inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" /> Add Class Group
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5">Class / Group Name</th>
                  <th className="px-6 py-3.5">Campus Location</th>
                  <th className="px-6 py-3.5">Enrolled Students</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {groups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-gray-500">
                      No class groups yet.
                    </td>
                  </tr>
                ) : (
                  groups.map((grp) => (
                    <tr key={grp.id} className="hover:bg-gray-50/80">
                      <td className="px-6 py-4 font-semibold text-gray-900">{grp.name}</td>
                      <td className="px-6 py-4 text-gray-600 text-xs">{grp.centreName}</td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                          {students.filter((s) => s.groupName === grp.name).length} Students
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingGroup(grp);
                              setGroupForm({ name: grp.name, centreId: grp.centreId });
                              setIsGroupModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                          >
                            <PencilSquareIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteGroup(grp.id)}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CENTRES */}
      {activeTab === 'centres' && (
        <div className="bg-white rounded-[1.5rem] shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-gray-900">Campus Centres ({centres.length})</h3>
              <p className="text-xs text-gray-500 mt-0.5">Manage physical school campuses &amp; coding labs</p>
            </div>
            <button
              onClick={() => {
                setEditingCentre(null);
                setCentreForm({ name: '', location: '', code: '' });
                setIsCentreModalOpen(true);
              }}
              className="bg-[#f59e0b] hover:bg-[#d97706] text-white text-xs font-semibold px-4 py-2 rounded-full inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" /> Add Campus Centre
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5">Campus Name</th>
                  <th className="px-6 py-3.5">Location</th>
                  <th className="px-6 py-3.5">Code</th>
                  <th className="px-6 py-3.5">Enrolled</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {centres.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-gray-500">
                      No campus centres configured yet.
                    </td>
                  </tr>
                ) : (
                  centres.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50/80">
                      <td className="px-6 py-4 font-semibold text-gray-900">{c.name}</td>
                      <td className="px-6 py-4 text-gray-600 text-xs">{c.location}</td>
                      <td className="px-6 py-4 font-mono text-xs text-gray-700">{c.code}</td>
                      <td className="px-6 py-4 text-xs font-semibold text-gray-700">
                        {students.filter((s) => s.centreName === c.name || s.centreId === c.id).length} Students
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingCentre(c);
                              setCentreForm({ name: c.name, location: c.location, code: c.code });
                              setIsCentreModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                          >
                            <PencilSquareIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteCentre(c.id)}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STUDENT MODAL */}
      {isStudentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[1.5rem] shadow-xl border border-gray-100 w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                {editingStudent ? 'Edit Student Account' : 'Add New Student'}
              </h3>
              <button onClick={() => setIsStudentModalOpen(false)} className="text-gray-400 hover:text-gray-700 cursor-pointer">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Student Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Chidinma Nwosu"
                  value={studentForm.name}
                  onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">8-Digit Access Code</label>
                <input
                  type="text"
                  placeholder="Auto-generated 8 digits"
                  value={studentForm.studentCode}
                  onChange={(e) => setStudentForm({ ...studentForm, studentCode: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Assigned Class Group</label>
                {groups.length > 0 ? (
                  <select
                    value={studentForm.groupName}
                    onChange={(e) => setStudentForm({ ...studentForm, groupName: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name} ({g.centreName})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. JSS 1 Gold"
                    value={studentForm.groupName}
                    onChange={(e) => setStudentForm({ ...studentForm, groupName: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Assigned World</label>
                <select
                  value={studentForm.assignedWorldId}
                  onChange={(e) => setStudentForm({ ...studentForm, assignedWorldId: parseInt(e.target.value, 10) })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                >
                  {WORLD_OPTIONS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsStudentModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 text-xs font-semibold bg-[#f59e0b] hover:bg-[#d97706] text-white rounded-full cursor-pointer"
                >
                  {actionLoading ? 'Saving...' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GROUP MODAL */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[1.5rem] shadow-xl border border-gray-100 w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                {editingGroup ? 'Edit Class Group' : 'Add Class Group'}
              </h3>
              <button onClick={() => setIsGroupModalOpen(false)} className="text-gray-400 hover:text-gray-700 cursor-pointer">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGroup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Group Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. JSS 2 Coding Lab"
                  value={groupForm.name}
                  onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Campus Location</label>
                <select
                  value={groupForm.centreId}
                  onChange={(e) => setGroupForm({ ...groupForm, centreId: parseInt(e.target.value, 10) })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                >
                  {centres.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGroupModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-[#f59e0b] hover:bg-[#d97706] text-white rounded-full cursor-pointer"
                >
                  Save Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CENTRE MODAL */}
      {isCentreModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[1.5rem] shadow-xl border border-gray-100 w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                {editingCentre ? 'Edit Campus Location' : 'Add Campus Location'}
              </h3>
              <button onClick={() => setIsCentreModalOpen(false)} className="text-gray-400 hover:text-gray-700 cursor-pointer">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCentre} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Campus Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Main Campus"
                  value={centreForm.name}
                  onChange={(e) => setCentreForm({ ...centreForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Location Address</label>
                <input
                  type="text"
                  placeholder="e.g. Lekki Phase 1, Lagos"
                  value={centreForm.location}
                  onChange={(e) => setCentreForm({ ...centreForm, location: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Centre Code</label>
                <input
                  type="text"
                  placeholder="e.g. main-campus"
                  value={centreForm.code}
                  onChange={(e) => setCentreForm({ ...centreForm, code: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-gray-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCentreModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-[#f59e0b] hover:bg-[#d97706] text-white rounded-full cursor-pointer"
                >
                  Save Campus
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
