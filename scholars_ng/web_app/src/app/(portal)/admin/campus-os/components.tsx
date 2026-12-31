'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  AcademicCapIcon,
  UserGroupIcon,
  UsersIcon,
  BanknotesIcon,
  BookOpenIcon,
  ArchiveBoxIcon,
  TruckIcon,
  ClipboardDocumentCheckIcon,
  HomeModernIcon,
  HeartIcon,
  EnvelopeIcon,
  CheckCircleIcon,
  BoltIcon,
  ArrowUpRightIcon,
  DocumentTextIcon,
  ChartBarIcon,
  CalendarIcon,
  ClockIcon,
  PlusIcon,
  ChatBubbleLeftRightIcon,
  PaperAirplaneIcon,
  DevicePhoneMobileIcon,
  QrCodeIcon,
  LinkIcon,
  ShieldCheckIcon,
  KeyIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { ArrowTrendingUpIcon } from '@heroicons/react/24/solid';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';

import AdmissionsDashboard, { type AdmissionSubtab } from '@/components/Dashboard/AdmissionsDashboard';
import api from '@/lib/api';
import AcademicSessionManager from './AcademicSessionManager';
import ClassManager from './ClassManager';
import SubjectManager from './SubjectManager';
import TimetableManager from './TimetableManager';
import TutorAssignmentManager from './TutorAssignmentManager';
import MessagingManager from './MessagingManager';
import ParentManager from './ParentManager';

export interface CampusBranch {
  id: string;
  tenant_id?: string;
  name: string;
  code: string;
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
  email?: string;
  principal_name?: string;
  principal_email?: string;
  is_main: boolean;
  status: string;
  student_count?: number;
  staff_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface CampusOSContextType {
  selectedCampusId: string;
  selectedCampus: string;
  setSelectedCampusId: (id: string) => void;
  setSelectedCampus: (name: string) => void;
  campuses: CampusBranch[];
  isLoadingCampuses: boolean;
  refreshCampuses: () => Promise<void>;
  isBranchModalOpen: boolean;
  setIsBranchModalOpen: (open: boolean) => void;
}

const CampusOSContext = React.createContext<CampusOSContextType>({
  selectedCampusId: 'all',
  selectedCampus: 'All Campuses (Multi-Campus)',
  setSelectedCampusId: () => {},
  setSelectedCampus: () => {},
  campuses: [],
  isLoadingCampuses: false,
  refreshCampuses: async () => {},
  isBranchModalOpen: false,
  setIsBranchModalOpen: () => {},
});

export const useCampusOS = () => React.useContext(CampusOSContext);
export const CampusOSProvider = CampusOSContext.Provider;


export type CampusOSTab =
  | 'academic'
  | 'attendance'
  | 'staff'
  | 'students'
  | 'parents'
  | 'financials'
  | 'library'
  | 'inventory'
  | 'transportation'
  | 'admission'
  | 'feed'
  | 'messaging'
  | 'mobile-app'
  | 'clinic'
  | 'hostel'
  | 'security'
  | 'discipline'
  | 'cafeteria'
  | 'co-curricular'
  | 'facilities'
  | 'alumni'
  | 'voice-ai';

type AcademicSubtab = 'overview' | 'session' | 'classes' | 'subjects' | 'assigned-tutors' | 'timetable';

export function AcademicOperationsHub() {
  const [subtab, setSubtab] = useState<AcademicSubtab>('overview');
  const [activeSessionLabel, setActiveSessionLabel] = useState<string>('');
  const [armsCount, setArmsCount] = useState<number | undefined>(undefined);
  const [subjectsCount, setSubjectsCount] = useState<number | undefined>(undefined);
  const [tutorsCount, setTutorsCount] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const s = params.get('subtab') as AcademicSubtab;
      if (s && ['overview', 'session', 'classes', 'subjects', 'assigned-tutors', 'timetable'].includes(s)) {
        setSubtab(s);
      }
    }
    api
      .get('/v1/campus/summary')
      .then((res) => {
        if (res?.data) {
          if (res.data.active_session) setActiveSessionLabel(res.data.active_session);
          if (res.data.class_arms !== undefined) setArmsCount(res.data.class_arms);
          if (res.data.subjects !== undefined) setSubjectsCount(res.data.subjects);
          if (res.data.assigned_tutors !== undefined) setTutorsCount(res.data.assigned_tutors);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubtabChange = (newSubtab: AcademicSubtab) => {
    setSubtab(newSubtab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('subtab', newSubtab);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const academicSubtabs: { id: AcademicSubtab; label: string; icon: any; count?: string }[] = [
    { id: 'overview', label: 'Overview', icon: ChartBarIcon, count: 'Pulse' },
    { id: 'session', label: 'Academic Session', icon: CalendarIcon, count: activeSessionLabel || undefined },
    { id: 'classes', label: 'Classes', icon: AcademicCapIcon, count: armsCount !== undefined ? `${armsCount} Arms` : undefined },
    { id: 'subjects', label: 'Subjects', icon: BookOpenIcon, count: subjectsCount !== undefined ? `${subjectsCount}` : undefined },
    { id: 'assigned-tutors', label: 'Assigned Tutors', icon: UserGroupIcon, count: tutorsCount !== undefined ? `${tutorsCount}` : undefined },
    { id: 'timetable', label: 'Timetable', icon: ClockIcon, count: 'Weekly Grid' },
  ];

  return (
    <div className="space-y-6">
      {/* Secondary Subtab Bar under Academic */}
      <div className="w-full overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex items-center gap-1.5 bg-gray-100/90 rounded-full p-1 border border-gray-200/70">
          {academicSubtabs.map((item) => {
            const Icon = item.icon;
            const active = subtab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSubtabChange(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#146ef5] shadow-sm border border-gray-200/60'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.count && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full ${
                      active ? 'bg-blue-50 text-[#146ef5] font-bold' : 'bg-white/70 text-gray-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 0. OVERVIEW (Moved to Front) */}
      {subtab === 'overview' && <TimetableManager />}

      {/* 1. ACADEMIC SESSION (Tenant-Isolated & Persistent Database Hub) */}
      {subtab === 'session' && <AcademicSessionManager />}

      {/* 2. CLASSES (Tenant-Isolated & Persistent Database Hub) */}
      {subtab === 'classes' && <ClassManager />}

      {/* 3. SUBJECTS (Tenant-Isolated & Persistent Database Hub) */}
      {subtab === 'subjects' && (
        <SubjectManager onSubjectsCountChange={(count) => setSubjectsCount(count)} />
      )}

      {/* 4. ASSIGNED TUTORS (Tenant-Isolated & Persistent Faculty Allocation Hub) */}
      {subtab === 'assigned-tutors' && (
        <TutorAssignmentManager onTutorsCountChange={(count) => setTutorsCount(count)} />
      )}

      {/* 5. MASTER TIMETABLE GRID (Persistent & Tenant-Isolated Engine) */}
      {subtab === 'timetable' && <TimetableManager />}
    </div>
  );
}

export function ParentsDashboard() {
  return <ParentManager />;
}

export { MessagingManager };
export const MessagingDashboard = MessagingManager;

type MobileRoleType = 'Parent' | 'Teacher' | 'Student' | 'Driver' | 'Assistant Driver' | 'Admin';

interface MobileAppAccount {
  id: string;
  userId: string;
  mobileUserId: string;
  name: string;
  contact: string;
  email: string;
  phone: string;
  role: MobileRoleType;
  campus: string;
  scopeDetail: string;
  permissionsSummary: string;
  deviceStatus: string;
  status: 'Active' | 'Invite Sent' | 'Suspended';
  inviteLink: string;
}

const ROLE_CONFIG: Record<
  MobileRoleType,
  {
    prefix: string;
    apiRole: string;
    badgeClass: string;
    defaultScopePlaceholder: string;
    permissionsSummary: string;
  }
> = {
  Parent: {
    prefix: 'MOB-PRN',
    apiRole: 'parent',
    badgeClass: 'bg-blue-50 text-[#146ef5] border-blue-200',
    defaultScopePlaceholder: 'e.g., Ward: Kelechi Okonkwo (SS 3 Science Diamond)',
    permissionsSummary: 'Sees linked wards’ results, fee invoices, attendance, bus GPS & teacher chat',
  },
  Teacher: {
    prefix: 'MOB-TCH',
    apiRole: 'teacher',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    defaultScopePlaceholder: 'e.g., Assigned: SS 1 – SS 3 Mathematics',
    permissionsSummary: 'Sees assigned class arms, CA mark-sheet entry, timetable & student attendance',
  },
  Student: {
    prefix: 'MOB-STD',
    apiRole: 'student',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    defaultScopePlaceholder: 'e.g., Class: SS 3 Science Diamond',
    permissionsSummary: 'Sees personal timetable, CBT homework, library catalog, meal wallet & digital ID',
  },
  Driver: {
    prefix: 'MOB-DRV',
    apiRole: 'driver',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    defaultScopePlaceholder: 'e.g., Bus Route A · Lekki Phase 1 – Admiralty',
    permissionsSummary: 'Sees assigned bus route manifest, student boarding check-in & live GPS telemetry',
  },
  'Assistant Driver': {
    prefix: 'MOB-DRV',
    apiRole: 'assistant_driver',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    defaultScopePlaceholder: 'e.g., Attendant · Bus Route A (Morning & Return)',
    permissionsSummary: 'Co-manages bus route manifest, student boarding & live GPS trip broadcast',
  },
  Admin: {
    prefix: 'MOB-ADM',
    apiRole: 'admin',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultScopePlaceholder: 'e.g., Vice Principal Academics / Bursar',
    permissionsSummary: 'Sees campus KPIs, bursary approvals, staff attendance logs & emergency broadcasts',
  },
};

export function MobileAppDashboard({ selectedCampus }: { selectedCampus: string }) {
  const { campuses } = useCampusOS();
  const [roleFilter, setRoleFilter] = useState<'All' | MobileRoleType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteRole, setInviteRole] = useState<MobileRoleType>('Parent');
  const defaultCampusName =
    selectedCampus !== 'All Campuses (Multi-Campus)'
      ? selectedCampus
      : campuses[0]?.name || 'Main Campus · Lekki Phase 1';
  const [inviteCampus, setInviteCampus] = useState<string>(defaultCampusName);
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientScope, setRecipientScope] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [provisionedResult, setProvisionedResult] = useState<{
    inviteCode: string;
    inviteLink: string;
    recipientName: string;
    role: string;
    loginEmail: string;
    temporaryPassword: string;
    isNewUser: boolean;
    emailSent: boolean;
    smsSent: boolean;
    deliveryNotes: string[];
  } | null>(null);
  const [accounts, setAccounts] = useState<MobileAppAccount[]>([]);

  useEffect(() => {
    if (selectedCampus !== 'All Campuses (Multi-Campus)') {
      setInviteCampus(selectedCampus);
    } else if (campuses.length > 0 && !inviteCampus) {
      setInviteCampus(campuses[0].name);
    }
  }, [selectedCampus, campuses, inviteCampus]);

  const activeBranch = campuses.find((c) => c.name === selectedCampus);
  const originBase = typeof window !== 'undefined' ? window.location.origin : 'https://scholars.ng';
  const activeCampusMeta = {
    appId: activeBranch?.code ? `RP-MOB-${activeBranch.code}` : 'RP-MOB-GLOBAL',
    appName:
      selectedCampus === 'All Campuses (Multi-Campus)'
        ? 'ResultsPro Mobile (iOS & Android)'
        : `ResultsPro Mobile · ${selectedCampus}`,
    bundleId: 'ng.scholars.app',
    version: 'v1.0.0 (App Store & Play Store)',
    deepLinkPrefix: `${originBase}/invite`,
    activeDevices: accounts.length,
  };

  const previewRoleMeta = ROLE_CONFIG[inviteRole];
  const previewMobileUserId = `${previewRoleMeta.prefix}-AUTO`;
  const previewInviteLink = `${activeCampusMeta.deepLinkPrefix}?code=${previewMobileUserId}`;

  const handleCopy = (text: string, idKey: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedId(idKey);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const mapRowToAccount = useCallback(
    (row: any): MobileAppAccount => {
      const normRole = String(row.role || 'parent').toLowerCase();
      const roleCap: MobileRoleType =
        normRole === 'teacher'
          ? 'Teacher'
          : normRole === 'student'
          ? 'Student'
          : normRole === 'driver' || normRole === 'bus_driver'
          ? 'Driver'
          : normRole === 'assistant_driver' || normRole === 'ass_driver' || normRole === 'bus_attendant'
          ? 'Assistant Driver'
          : normRole === 'admin' || normRole === 'school_admin' || normRole === 'principal'
          ? 'Admin'
          : 'Parent';
      const uid =
        row.invite_code ||
        row.account_id ||
        `${ROLE_CONFIG[roleCap].prefix}-${String(row.id || '').slice(0, 6).toUpperCase()}`;
      const rawStatus = String(row.account_status || row.status || 'ACTIVE').toUpperCase();
      const mappedStatus: MobileAppAccount['status'] =
        rawStatus === 'SUSPENDED' || rawStatus === 'REVOKED'
          ? 'Suspended'
          : rawStatus === 'INVITE_SENT' || rawStatus === 'INVITED'
          ? 'Invite Sent'
          : 'Active';
      return {
        id: String(row.id),
        userId: String(row.user_id || ''),
        mobileUserId: uid,
        name: row.full_name || row.user_name || 'User',
        email: String(row.email || ''),
        phone: String(row.phone || ''),
        contact: [row.phone, row.email].filter(Boolean).join(' · ') || 'Bound account',
        role: roleCap,
        campus:
          row.campus_name ||
          (selectedCampus === 'All Campuses (Multi-Campus)'
            ? campuses[0]?.name || 'Main Campus · Lekki Phase 1'
            : selectedCampus),
        scopeDetail: row.linked_ward_or_class || row.ward_name || `${roleCap} Account`,
        permissionsSummary: ROLE_CONFIG[roleCap].permissionsSummary,
        deviceStatus: row.device_platform || row.device_model || row.app_version || 'iOS / Android',
        status: mappedStatus,
        inviteLink: `${originBase}/invite?code=${encodeURIComponent(uid)}`,
      };
    },
    [selectedCampus, campuses, originBase]
  );

  const loadAccounts = useCallback(async () => {
    try {
      const res = await api.get('/v1/mobile-accounts');
      const list = Array.isArray(res.data) ? res.data : res.data?.accounts || [];
      setAccounts(list.map(mapRowToAccount));
    } catch (err) {
      console.error('Failed to load mobile app accounts:', err);
    }
  }, [mapRowToAccount]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    if (!recipientName.trim()) {
      setErrorBanner('Full name is required.');
      return;
    }
    if (!recipientEmail.trim() && !recipientPhone.trim()) {
      setErrorBanner('Provide at least an email address or a phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/v1/mobile-accounts', {
        full_name: recipientName.trim(),
        email: recipientEmail.trim(),
        phone: recipientPhone.trim(),
        role: ROLE_CONFIG[inviteRole].apiRole,
        linked_ward_or_class:
          recipientScope.trim() || `${inviteRole} Account · Scoped to ${inviteCampus}`,
        device_platform: 'Invite Sent · Awaiting Login',
        send_invite: true,
      });

      const data = res.data || {};
      const finalCode = data.invite_code || previewMobileUserId;
      const finalLink = `${originBase}/invite?code=${encodeURIComponent(finalCode)}`;

      setProvisionedResult({
        inviteCode: finalCode,
        inviteLink: finalLink,
        recipientName: recipientName.trim(),
        role: inviteRole,
        loginEmail: data.login_email || recipientEmail.trim(),
        temporaryPassword: data.temporary_password || '',
        isNewUser: Boolean(data.is_new_user),
        emailSent: Boolean(data.email_sent),
        smsSent: Boolean(data.sms_sent),
        deliveryNotes: Array.isArray(data.delivery_notes) ? data.delivery_notes : [],
      });

      setRecipientName('');
      setRecipientEmail('');
      setRecipientPhone('');
      setRecipientScope('');
      await loadAccounts();
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to provision mobile app account';
      setErrorBanner(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvite = async (acc: MobileAppAccount) => {
    setBusyRowId(acc.id);
    setErrorBanner(null);
    try {
      const res = await api.patch('/v1/mobile-accounts', {
        id: acc.id,
        action: 'resend',
      });
      const data = res.data || {};
      setProvisionedResult({
        inviteCode: acc.mobileUserId,
        inviteLink: acc.inviteLink,
        recipientName: acc.name,
        role: acc.role,
        loginEmail: acc.email,
        temporaryPassword: '',
        isNewUser: false,
        emailSent: Boolean(data.email_sent),
        smsSent: Boolean(data.sms_sent),
        deliveryNotes: Array.isArray(data.delivery_notes) ? data.delivery_notes : [],
      });
    } catch (err: any) {
      setErrorBanner(err?.response?.data?.error || 'Failed to resend invite.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleToggleSuspend = async (acc: MobileAppAccount) => {
    const nextStatus = acc.status === 'Suspended' ? 'ACTIVE' : 'SUSPENDED';
    setBusyRowId(acc.id);
    setErrorBanner(null);
    try {
      await api.patch('/v1/mobile-accounts', {
        id: acc.id,
        account_status: nextStatus,
      });
      await loadAccounts();
    } catch (err: any) {
      setErrorBanner(err?.response?.data?.error || 'Failed to update account status.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleRevokeAccount = async (acc: MobileAppAccount) => {
    setBusyRowId(acc.id);
    setErrorBanner(null);
    try {
      await api.delete(`/v1/mobile-accounts?id=${encodeURIComponent(acc.id)}`);
      await loadAccounts();
    } catch (err: any) {
      setErrorBanner(err?.response?.data?.error || 'Failed to revoke account.');
    } finally {
      setBusyRowId(null);
    }
  };

  const filteredAccounts = accounts.filter((acc) => {
    const matchesCampus =
      selectedCampus === 'All Campuses (Multi-Campus)' || acc.campus === selectedCampus;
    const matchesRole = roleFilter === 'All' || acc.role === roleFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      acc.name.toLowerCase().includes(q) ||
      acc.email.toLowerCase().includes(q) ||
      acc.phone.toLowerCase().includes(q) ||
      acc.contact.toLowerCase().includes(q) ||
      acc.mobileUserId.toLowerCase().includes(q) ||
      acc.role.toLowerCase().includes(q) ||
      acc.scopeDetail.toLowerCase().includes(q) ||
      acc.status.toLowerCase().includes(q);
    return matchesCampus && matchesRole && matchesSearch;
  });

  const parentCount = accounts.filter((a) => a.role === 'Parent').length;
  const teacherCount = accounts.filter((a) => a.role === 'Teacher').length;
  const studentDriverCount = accounts.filter(
    (a) => a.role === 'Student' || a.role === 'Driver' || a.role === 'Assistant Driver'
  ).length;
  const adminCount = accounts.filter((a) => a.role === 'Admin').length;

  return (
    <div className="space-y-6">
      {/* Top Assigned Campus Mobile App Instance Banner */}
      <div className="bg-gradient-to-r from-[#0a2e70] via-[#146ef5] to-[#0d47a1] rounded-[1.5rem] p-6 sm:p-8 text-white shadow-sm relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10">
          <div className="lg:col-span-7 space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-wider backdrop-blur-sm">
              <DevicePhoneMobileIcon className="w-4 h-4" />
              <span>Assigned Campus Mobile App Instance</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {activeCampusMeta.appName}
            </h2>
            <p className="text-sm text-white/80 max-w-2xl leading-relaxed">
              Every campus is provisioned with a dedicated mobile app instance. When you send a role-specific invite link below, a unique <strong>Mobile App User ID</strong> is automatically bound to the user&apos;s account so logging in immediately loads only the classes, wards, bus routes, or admin tools for their role and campus.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
              <span className="bg-black/25 px-3 py-1.5 rounded-full font-mono">
                App ID: <strong>{activeCampusMeta.appId}</strong>
              </span>
              <span className="bg-black/25 px-3 py-1.5 rounded-full font-mono">
                Bundle: <strong>{activeCampusMeta.bundleId}</strong>
              </span>
              <span className="bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 px-3 py-1.5 rounded-full font-semibold">
                ● {activeCampusMeta.version} · Live
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
              <div className="text-xs text-white/70">Parent App IDs</div>
              <div className="text-2xl font-bold mt-1">{parentCount}</div>
              <div className="text-[11px] text-emerald-300 mt-0.5">MOB-PRN-*</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
              <div className="text-xs text-white/70">Teacher App IDs</div>
              <div className="text-2xl font-bold mt-1">{teacherCount}</div>
              <div className="text-[11px] text-purple-200 mt-0.5">MOB-TCH-*</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
              <div className="text-xs text-white/70">Student / Driver IDs</div>
              <div className="text-2xl font-bold mt-1">{studentDriverCount}</div>
              <div className="text-[11px] text-white/90 mt-0.5">MOB-STD / DRV</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
              <div className="text-xs text-white/70">Admin App IDs</div>
              <div className="text-2xl font-bold mt-1">{adminCount}</div>
              <div className="text-[11px] text-blue-200 mt-0.5">MOB-ADM-*</div>
            </div>
          </div>
        </div>
      </div>

      {/* Two-Column Layout: Role-Specific Invite Generator + Live Mobile Account Registry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Send Role-Specific Invite & Bind Mobile App User ID */}
        <form
          onSubmit={handleSendInvite}
          className="lg:col-span-5 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 space-y-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                Provision Mobile App ID &amp; Send Invite
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Generate a role-scoped deep link for Parents, Teachers, Bus Drivers, or Co-Admins.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-[#146ef5] text-[11px] font-bold">
              <KeyIcon className="w-3.5 h-3.5" /> Auto-Bind ID
            </span>
          </div>

          {errorBanner && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {errorBanner}
            </div>
          )}

          {provisionedResult && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-2">
              <div className="flex items-start gap-2 font-semibold">
                <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Provisioned <strong>{provisionedResult.recipientName}</strong> ({provisionedResult.role}) · Code{' '}
                  <span className="font-mono">{provisionedResult.inviteCode}</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {provisionedResult.emailSent && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                    ✓ Email Sent
                  </span>
                )}
                {provisionedResult.smsSent && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                    ✓ SMS Sent
                  </span>
                )}
                {provisionedResult.deliveryNotes.map((note, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-medium">
                    {note}
                  </span>
                ))}
              </div>
              {provisionedResult.isNewUser && provisionedResult.temporaryPassword && (
                <div className="bg-white/90 border border-emerald-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <div className="font-mono text-[11px] text-gray-800 truncate">
                    Login: <strong>{provisionedResult.loginEmail}</strong> · Temp PW:{' '}
                    <strong>{provisionedResult.temporaryPassword}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `ResultsPro Mobile Invite\nCode: ${provisionedResult.inviteCode}\nLink: ${provisionedResult.inviteLink}\nEmail: ${provisionedResult.loginEmail}\nTemp Password: ${provisionedResult.temporaryPassword}`,
                        'temp-creds'
                      )
                    }
                    className="text-[11px] font-bold text-[#146ef5] hover:underline shrink-0 cursor-pointer"
                  >
                    {copiedId === 'temp-creds' ? 'Copied!' : 'Copy Details'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Step 1: Select Role */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              1. Select Stakeholder Role
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(['Parent', 'Teacher', 'Student', 'Driver', 'Assistant Driver', 'Admin'] as MobileRoleType[]).map((r) => {
                const active = inviteRole === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setInviteRole(r)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#146ef5] text-white border-[#146ef5] shadow-sm'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Select Assigned Campus */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
              2. Assigned Campus App Scope
            </label>
            <select
              value={inviteCampus}
              onChange={(e) => setInviteCampus(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#146ef5]"
            >
              {campuses.length > 0 ? (
                campuses.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))
              ) : (
                <option value={inviteCampus}>{inviteCampus}</option>
              )}
            </select>
          </div>

          {/* Step 3: Recipient Details */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                3. Full Name / Title
              </label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={
                  inviteRole === 'Parent'
                    ? 'e.g. Mr. & Mrs. B. Okafor'
                    : inviteRole === 'Driver' || inviteRole === 'Assistant Driver'
                    ? 'e.g. Mr. Kolawole Balogun'
                    : inviteRole === 'Teacher'
                    ? 'e.g. Mrs. Grace Nwachukwu'
                    : inviteRole === 'Student'
                    ? 'e.g. Chinedu Eze'
                    : 'e.g. Mr. Segun Lawal (VP)'
                }
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-900 focus:outline-none focus:border-[#146ef5]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  4a. Email (Invite &amp; Login)
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-900 focus:outline-none focus:border-[#146ef5]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  4b. Phone (Termii SMS)
                </label>
                <input
                  type="tel"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="+234 803 000 0000"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-900 focus:outline-none focus:border-[#146ef5]"
                />
              </div>
            </div>
          </div>

          {/* Step 4: Role Context Binding (Ward / Class / Route / Office) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
              5. Role Assignment &amp; Data Scope
            </label>
            <input
              type="text"
              value={recipientScope}
              onChange={(e) => setRecipientScope(e.target.value)}
              placeholder={previewRoleMeta.defaultScopePlaceholder}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-900 focus:outline-none focus:border-[#146ef5]"
            />
          </div>

          {/* Auto-Generated Mobile App User ID & Role Deep-Link Preview Box */}
          <div className="rounded-2xl bg-blue-50/70 border border-blue-200/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Auto-Assigned Mobile App User ID
              </span>
              <span className="font-mono text-xs font-bold text-[#146ef5] bg-white px-2.5 py-1 rounded-lg border border-blue-200">
                {previewMobileUserId}
              </span>
            </div>

            <div className="text-xs text-gray-700 leading-relaxed flex items-start gap-1.5">
              <ShieldCheckIcon className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>What they see on login:</strong> {previewRoleMeta.permissionsSummary}
              </span>
            </div>

            <div className="pt-2 border-t border-blue-200/60 flex items-center justify-between gap-2">
              <code className="text-[11px] text-gray-600 truncate flex-1">{previewInviteLink}</code>
              <button
                type="button"
                onClick={() => handleCopy(previewInviteLink, 'preview-link')}
                className="text-xs font-bold text-[#146ef5] hover:underline shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <LinkIcon className="w-3.5 h-3.5" />
                {copiedId === 'preview-link' ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#146ef5] hover:bg-[#105bd1] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-full shadow-sm shadow-[#146ef5]/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <PaperAirplaneIcon className="w-4 h-4" />
            {submitting ? 'Provisioning Account...' : `Provision Account & Send ${inviteRole} Invite`}
          </button>
        </form>

        {/* Right Column: Provisioned Mobile App Accounts & User IDs Table */}
        <div className="lg:col-span-7 bg-white rounded-[1.5rem] shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Campus Mobile App Accounts &amp; Bound User IDs
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Showing {filteredAccounts.length} accounts bound to{' '}
                  <span className="font-semibold text-gray-800">{selectedCampus}</span>.
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-64">
                <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, code, phone, email..."
                  className="w-full rounded-full border border-gray-200 bg-gray-50 pl-9 pr-8 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#146ef5] focus:bg-white transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <XMarkIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Role Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Parent', 'Teacher', 'Student', 'Driver', 'Assistant Driver', 'Admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    roleFilter === r
                      ? 'bg-[#146ef5] text-white shadow-xs'
                      : 'bg-gray-100 text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {r === 'All' ? 'All Roles' : r}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-gray-100">
            {filteredAccounts.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500">
                {searchQuery.trim()
                  ? `No provisioned accounts match "${searchQuery.trim()}".`
                  : 'No provisioned mobile app accounts found for this filter.'}
              </div>
            ) : (
              filteredAccounts.map((acc) => {
              const roleMeta = ROLE_CONFIG[acc.role];
              const isBusy = busyRowId === acc.id;
              return (
                <div
                  key={acc.id}
                  className="p-5 hover:bg-gray-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#146ef5] bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
                        {acc.mobileUserId}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${roleMeta.badgeClass}`}
                      >
                        {acc.role}
                      </span>
                      <span className="text-xs font-medium text-gray-400">· {acc.campus}</span>
                    </div>

                    <div className="font-bold text-sm text-gray-900">{acc.name}</div>
                    <div className="text-xs text-gray-500">{acc.contact}</div>
                    <div className="text-xs font-medium text-gray-800">{acc.scopeDetail}</div>
                    <div className="text-[11px] text-gray-500 flex items-center gap-1.5">
                      <QrCodeIcon className="w-3.5 h-3.5 text-[#146ef5] shrink-0" />
                      <span>{acc.permissionsSummary}</span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-start sm:items-end justify-between gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        acc.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : acc.status === 'Suspended'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {acc.status === 'Active'
                        ? `● ${acc.deviceStatus}`
                        : acc.status === 'Suspended'
                        ? '● Suspended'
                        : '● Invite Sent · Pending Login'}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.inviteLink, acc.id)}
                        className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-[#146ef5] text-[11px] font-semibold text-gray-700 hover:text-[#146ef5] transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <LinkIcon className="w-3 h-3" />
                        {copiedId === acc.id ? 'Copied!' : 'Copy Link'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResendInvite(acc)}
                        className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-[#146ef5] text-[11px] font-semibold text-gray-700 hover:text-[#146ef5] disabled:opacity-50 cursor-pointer"
                      >
                        Resend
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleSuspend(acc)}
                        className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-amber-500 text-[11px] font-semibold text-gray-700 hover:text-amber-700 disabled:opacity-50 cursor-pointer"
                      >
                        {acc.status === 'Suspended' ? 'Reactivate' : 'Suspend'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRevokeAccount(acc)}
                        className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-red-500 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
