'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  fetchOrganisations as apiFetchOrgs,
  saveOrganisation as apiSaveOrg,
  toggleGoogleAds as apiToggleAds,
  deleteOrganisation as apiDeleteOrg,
  fetchUsers as apiFetchUsers,
  saveUser as apiSaveUser,
  assignWorld as apiAssignWorld,
  deleteUser as apiDeleteUser,
  fetchSubscriptions as apiFetchSubs,
  saveSubscription as apiSaveSub,
  generateEmbedToken as apiGenerateEmbedToken,
  sendForgotPasswordCode,
  resetPasswordWithCode,
} from '@/services/api';
import { authenticateUser, completeMfaLogin } from '@/services/rbac';
import { clearClientSession } from '@/lib/auth/clientSession';
import { clearWorkspaceOrgIds } from '@/lib/workspaceOrg';
import {
  IconBuildingSkyscraper,
  IconUsers,
  IconCreditCard,
  IconCode,
  IconCopy,
  IconCheck,
  IconPlus,
  IconEdit,
  IconTrash,
  IconSearch,
  IconToggleLeft,
  IconToggleRight,
  IconShieldCheck,
  IconLogout,
  IconWorld,
  IconSchool,
  IconKey,
  IconAlertCircle,
  IconX,
  IconCrown,
  IconRefresh,
  IconPhone,
  IconMail,
  IconFilter,
  IconLoader2,
  IconFolderPlus,
  IconRocket,
  IconDeviceLaptop,
  IconMapPin,
  IconEye,
  IconEyeOff,
  IconLock,
  IconArrowRight,
  IconSparkles,
} from '@tabler/icons-react';
import { getCharacterAvatarUrl, getCdnUrl } from '@/utils/cdn';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import { PuzzleProDashboardLayout, DashboardMenuItem } from '@/components/layout/ModernDashboardLayout';

const AVATAR_OPTIONS = Array.from(
  { length: 20 },
  (_, i) => getCdnUrl(`/images/character${i + 1}.jpg`)
);

// Types for Admin Platform Modules
export interface CentreItem {
  id: number;
  organisationId: string;
  name: string;
  location?: string;
  code?: string;
}

export interface Organisation {
  id: string;
  name: string;
  domain: string;
  contactEmail: string;
  contactPhone: string;
  contact_email?: string;
  contact_phone?: string;
  password?: string;
  logoUrl?: string;
  type?: string;
  token: string;
  googleAdsEnabled: boolean;
  activeStudents: number;
  groups: string[]; // Groups/classes tied specifically to this School or Family
  centres?: CentreItem[]; // Multiple campus / location centres
  createdAt: string;
}

export interface PlatformUser {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  studentCode: string; // 8-digit access code (e.g. 84920193)
  role: 'student' | 'teacher' | 'org_admin';
  organisationId: string;
  organisationName: string;
  centreId?: number;
  centreName?: string;
  groupName: string; // Belongs to school/family's groups
  assignedWorldId: number; // 1 to 5
  totalXP: number;
  status: 'active' | 'suspended';
}

export interface Subscription {
  id: string;
  organisationId?: string;
  organisationName?: string;
  userEmail?: string;
  planName: string;
  status: string;
  seats: number;
  price: string;
  renewalDate: string;
}

export default function AdminControlsPage() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [mfaPendingUserId, setMfaPendingUserId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState<string>('');

  // Active Module State & Loading Transitions
  const [activeTab, setActiveTab] = useState<'organisations' | 'users' | 'subscriptions'>('organisations');
  const [isLoadingModule, setIsLoadingModule] = useState<boolean>(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [userOrgFilter, setUserOrgFilter] = useState<string>('ALL');
  const [userGroupFilter, setUserGroupFilter] = useState<string>('ALL');
  const [copiedTokenId, setCopiedTokenId] = useState<string | null>(null);
  const [copiedStudentCodeId, setCopiedStudentCodeId] = useState<string | null>(null);

  // Pagination State
  const [orgPage, setOrgPage] = useState<number>(1);
  const [userPage, setUserPage] = useState<number>(1);
  const [subPage, setSubPage] = useState<number>(1);
  const itemsPerPage = 8;

  useEffect(() => {
    setOrgPage(1);
    setUserPage(1);
    setSubPage(1);
  }, [searchQuery, userOrgFilter, userGroupFilter]);

  // Tab switch with animated loading state
  const handleTabChange = (tab: 'organisations' | 'users' | 'subscriptions') => {
    if (tab === activeTab) return;
    setIsLoadingModule(true);
    setActiveTab(tab);
    setSearchQuery('');
    setTimeout(() => {
      setIsLoadingModule(false);
    }, 280);
  };

  // Initial Seed Data / LocalStorage State
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [usersList, setUsersList] = useState<PlatformUser[]>([]);
  const [subscriptionsList, setSubscriptionsList] = useState<Subscription[]>([]);

  // Modals
  const [embedModalOrg, setEmbedModalOrg] = useState<Organisation | null>(null);
  const [isRotatingEmbedToken, setIsRotatingEmbedToken] = useState(false);
  const [isOrgModalOpen, setIsOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organisation | null>(null);
  const [orgForm, setOrgForm] = useState({
    name: '',
    domain: '',
    contactEmail: '',
    contactPhone: '',
    googleAdsEnabled: true,
    groupsText: '', // Comma-separated list of groups
  });

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<PlatformUser | null>(null);
  const [userForm, setUserForm] = useState({
    name: '',
    avatar: AVATAR_OPTIONS[0],
    studentCode: '',
    role: 'student' as 'student' | 'teacher' | 'org_admin',
    organisationId: '',
    groupName: '',
    customGroupName: '',
    assignedWorldId: 1,
  });

  // Helper to generate a unique 8-digit access code for students
  const generate8DigitCode = () => {
    return Math.floor(10000000 + Math.random() * 90000000).toString();
  };

  // Check auth session on load & seed defaults
  const loadControlsDBData = async () => {
    try {
      const [apiOrgs, apiUsers, apiSubs] = await Promise.all([
        apiFetchOrgs(),
        apiFetchUsers(),
        apiFetchSubs(),
      ]);

      setOrganisations(apiOrgs || []);
      setUsersList(apiUsers || []);
      setSubscriptionsList(apiSubs || []);
    } catch (e) {}
  };

  useEffect(() => {
    const savedAuth = localStorage.getItem('puzzlepro_admin_session');
    if (savedAuth === 'authenticated') {
      setIsAuthenticated(true);
    }
    loadControlsDBData();
  }, []);

  const saveOrgs = (newOrgs: Organisation[]) => {
    setOrganisations(newOrgs);
    try {
      localStorage.setItem('puzzlepro_admin_orgs', JSON.stringify(newOrgs));
    } catch (e) {}
  };

  const saveUsers = (newUsers: PlatformUser[]) => {
    setUsersList(newUsers);
    try {
      localStorage.setItem('puzzlepro_admin_users', JSON.stringify(newUsers));
    } catch (e) {}
  };

  const saveSubs = (newSubs: Subscription[]) => {
    setSubscriptionsList(newSubs);
    try {
      localStorage.setItem('puzzlepro_admin_subs', JSON.stringify(newSubs));
    } catch (e) {}
  };

  const router = useRouter();

  // Forgot Password modal state
  const [showForgotModal, setShowForgotModal] = useState<boolean>(false);
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetEmail, setResetEmail] = useState<string>('');
  const [resetCode, setResetCode] = useState<string>('');
  const [newResetPassword, setNewResetPassword] = useState<string>('');
  const [showNewResetPassword, setShowNewResetPassword] = useState<boolean>(false);
  const [resetMsg, setResetMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [resetLoading, setResetLoading] = useState<boolean>(false);
  const [demoResetCode, setDemoResetCode] = useState<string | null>(null);

  const handleSendResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) {
      setResetMsg({ type: 'error', text: 'Please enter your account email address.' });
      return;
    }
    setResetLoading(true);
    setResetMsg(null);
    const res = await sendForgotPasswordCode(resetEmail);
    setResetLoading(false);

    if (res.success) {
      setResetStep(2);
      if (res.code) {
        setDemoResetCode(res.code);
        setResetCode(res.code);
      }
      setResetMsg({ type: 'success', text: `6-digit reset code sent to ${resetEmail}` });
    } else {
      setResetMsg({ type: 'error', text: res.error || 'Failed to send reset code.' });
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetCode || !newResetPassword) {
      setResetMsg({ type: 'error', text: 'Please enter both the reset code and a new password.' });
      return;
    }
    setResetLoading(true);
    setResetMsg(null);
    const res = await resetPasswordWithCode(resetEmail, resetCode, newResetPassword);
    setResetLoading(false);

    if (res.success) {
      setResetMsg({ type: 'success', text: 'Password successfully reset! You can now sign in.' });
      setTimeout(() => {
        setShowForgotModal(false);
        setResetStep(1);
        setResetMsg(null);
        setLoginEmail(resetEmail);
        setLoginPassword(newResetPassword);
      }, 1500);
    } else {
      setResetMsg({ type: 'error', text: res.error || 'Invalid or expired reset code.' });
    }
  };

  // Animated Login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setAuthError('');

    const res = await authenticateUser(loginEmail, loginPassword);
    if ('error' in res) {
      setAuthError(res.error);
      setIsLoggingIn(false);
      return;
    }
    if ('mfaRequired' in res) {
      setMfaPendingUserId(res.userId);
      setIsLoggingIn(false);
      return;
    }

    if (res.redirectUrl && res.redirectUrl !== '/controls') {
      router.push(res.redirectUrl);
    } else {
      setIsAuthenticated(true);
      localStorage.setItem('puzzlepro_admin_session', 'authenticated');
      await loadControlsDBData();
    }
    setIsLoggingIn(false);
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaPendingUserId) return;
    setIsLoggingIn(true);
    setAuthError('');

    const res = await completeMfaLogin(mfaPendingUserId, mfaCode, loginEmail);
    if ('error' in res) {
      setAuthError(res.error);
      setIsLoggingIn(false);
      return;
    }

    setMfaPendingUserId(null);
    setMfaCode('');
    if (res.redirectUrl && res.redirectUrl !== '/controls') {
      router.push(res.redirectUrl);
    } else {
      setIsAuthenticated(true);
      localStorage.setItem('puzzlepro_admin_session', 'authenticated');
      await loadControlsDBData();
    }
    setIsLoggingIn(false);
  };

  const handleLogout = async () => {
    await clearClientSession();
    clearWorkspaceOrgIds();
    setIsAuthenticated(false);
    localStorage.removeItem('puzzlepro_admin_session');
    localStorage.removeItem('puzzlepro_school_session');
    localStorage.removeItem('puzzlepro_family_session');
  };

  // Copy iFrame Embed Code
  const copyEmbedCode = (org: Organisation) => {
    const embedCode = `<iframe src="https://games.resultspro.ng/embed?org_token=${org.token}" width="100%" height="750px" frameborder="0" allowfullscreen></iframe>`;
    navigator.clipboard.writeText(embedCode);
    setCopiedTokenId(org.id);
    setTimeout(() => setCopiedTokenId(null), 2500);
  };

  const handleRegenerateEmbedToken = async (org: Organisation) => {
    setIsRotatingEmbedToken(true);
    try {
      const nextToken = await apiGenerateEmbedToken(org.id, 365);
      if (nextToken) {
        const updated = { ...org, token: nextToken };
        setEmbedModalOrg(updated);
        setOrganisations((prev) => prev.map((o) => (o.id === org.id ? updated : o)));
      }
    } finally {
      setIsRotatingEmbedToken(false);
    }
  };

  // Copy Student 8-Digit Access Code
  const copyStudentCode = (userId: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedStudentCodeId(userId);
    setTimeout(() => setCopiedStudentCodeId(null), 2000);
  };

  // Toggle Google Ads per Org
  const toggleGoogleAds = async (orgId: string) => {
    const org = organisations.find((o) => o.id === orgId);
    if (org) {
      await apiToggleAds(orgId, !org.googleAdsEnabled);
      await loadControlsDBData();
    }
  };

  // Create/Update Org with Tied Groups
  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgForm.name) return;

    const parsedGroups = orgForm.groupsText
      .split(',')
      .map((g) => g.trim())
      .filter((g) => g.length > 0);

    const tokenRandom = Math.random().toString(36).substring(2, 8).toUpperCase();
    const orgId = editingOrg ? editingOrg.id : `org_${Date.now().toString().slice(-4)}`;

    await apiSaveOrg({
      id: orgId,
      name: orgForm.name,
      domain: orgForm.domain || `${orgForm.name.toLowerCase().replace(/\s+/g, '')}.com`,
      contactEmail: orgForm.contactEmail || `admin@${orgForm.name.toLowerCase().replace(/\s+/g, '')}.com`,
      contactPhone: orgForm.contactPhone || '+1 (555) 000-0000',
      token: editingOrg ? editingOrg.token : `TOKEN_${orgForm.name.substring(0, 4).toUpperCase()}_${tokenRandom}`,
      googleAdsEnabled: orgForm.googleAdsEnabled,
      groups: parsedGroups,
    });

    setIsOrgModalOpen(false);
    setEditingOrg(null);
    setOrgForm({ name: '', domain: '', contactEmail: '', contactPhone: '', googleAdsEnabled: true, groupsText: '' });
    await loadControlsDBData();
  };

  const handleDeleteOrg = async (id: string) => {
    if (confirm('Are you sure you want to delete this school / family?')) {
      await apiDeleteOrg(id);
      await loadControlsDBData();
    }
  };

  // Create/Update User with School/Family-Tied Group
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.name) return;

    const targetOrg = organisations.find((o) => o.id === userForm.organisationId) || organisations[0];
    const finalGroup = userForm.groupName === '__NEW_CUSTOM_GROUP__' ? userForm.customGroupName : userForm.groupName;
    const finalStudentCode = userForm.studentCode || generate8DigitCode();

    await apiSaveUser({
      id: editingUser ? editingUser.id : undefined,
      name: userForm.name,
      avatar: userForm.avatar || AVATAR_OPTIONS[0],
      studentCode: finalStudentCode,
      role: userForm.role,
      organisationId: targetOrg ? targetOrg.id : '',
      organisationName: targetOrg ? targetOrg.name : '',
      groupName: finalGroup || 'Default Group A',
      assignedWorldId: userForm.assignedWorldId || 1,
    });

    setIsUserModalOpen(false);
    setEditingUser(null);
    setUserForm({ name: '', avatar: AVATAR_OPTIONS[0], studentCode: '', role: 'student', organisationId: '', groupName: '', customGroupName: '', assignedWorldId: 1 });
    await loadControlsDBData();
  };

  const handleDeleteUser = async (id: string) => {
    if (confirm('Delete this student account?')) {
      await apiDeleteUser(id);
      await loadControlsDBData();
    }
  };

  // Change Assigned World
  const handleAssignWorld = async (userId: string, newWorldId: number) => {
    await apiAssignWorld(userId, newWorldId);
    await loadControlsDBData();
  };

  // Create Subscription
  const [subForm, setSubForm] = useState({
    organisationName: '',
    userEmail: '',
    planName: 'Pro Explorer' as 'Free Starter' | 'Pro Explorer' | 'School Enterprise',
    seats: 25,
    price: '$99/mo',
    renewalDate: '2026-12-31',
  });

  const [isSubModalOpen, setIsSubModalOpen] = useState(false);

  const handleSaveSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subForm.organisationName || !subForm.userEmail) return;

    await apiSaveSub({
      id: `sub_${Date.now().toString().slice(-4)}`,
      organisationName: subForm.organisationName,
      userEmail: subForm.userEmail,
      planName: subForm.planName,
      status: 'active',
      seats: subForm.seats,
      price: subForm.price,
      renewalDate: subForm.renewalDate,
    });
    setIsSubModalOpen(false);
    await loadControlsDBData();
  };

  // Dynamically calculate groups tied to selected School/Family for filtering
  const selectedOrgObj = organisations.find((o) => o.id === userOrgFilter);
  const availableGroupsForFilter = userOrgFilter === 'ALL'
    ? Array.from(new Set(organisations.flatMap((o) => o.groups || []).concat(usersList.map((u) => u.groupName))))
    : (selectedOrgObj?.groups || Array.from(new Set(usersList.filter((u) => u.organisationId === userOrgFilter).map((u) => u.groupName))));

  // Handle Org Filter Change and reset group if not tied to org
  const handleOrgFilterChange = (orgId: string) => {
    setUserOrgFilter(orgId);
    if (orgId === 'ALL') return;
    const org = organisations.find((o) => o.id === orgId);
    if (org && userGroupFilter !== 'ALL' && !org.groups.includes(userGroupFilter)) {
      setUserGroupFilter('ALL');
    }
  };

  // Dynamically calculate groups tied to selected School/Family for User Modal
  const modalSelectedOrg = organisations.find((o) => o.id === (userForm.organisationId || organisations[0]?.id));
  const modalGroups = modalSelectedOrg?.groups || ['Default Group A'];

  // ==========================================
  // UNAUTHENTICATED LOGIN SCREEN (Shared Login UI)
  // ==========================================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex">
        {/* Left Panel - Branding & Aesthetic */}
        <div className="hidden lg:flex w-[55%] relative overflow-hidden bg-[#0B1021]">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/20 blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-600/20 blur-[150px]" />

          <div className="relative z-10 w-full h-full flex flex-col justify-between p-16">
            <div className="flex items-center space-x-3">
              <Image src="/logo.png" alt="PuzzlePRO" width={64} height={64} className="object-contain" priority />
              <div>
                <h1 className="font-bold text-white text-3xl tracking-tight">PuzzlePRO</h1>
                <p className="text-blue-400 font-semibold text-xs uppercase tracking-widest">EDU SUITE</p>
              </div>
            </div>

            <div className="max-w-xl">
              <div className="inline-flex items-center space-x-2 bg-blue-500/10 border border-blue-500/20 text-blue-300 px-4 py-1.5 rounded-full text-sm font-medium mb-6">
                <IconSparkles className="w-4 h-4" />
                <span>Version 2.0 Released</span>
              </div>
              <h2 className="text-5xl font-bold text-white leading-[1.1] tracking-tight mb-6">
                The Engine Powering Modern Coding Education.
              </h2>
              <p className="text-slate-400 text-lg leading-relaxed mb-10">
                Manage schools, families, 8-digit student access codes, and gamified coding worlds from one centralized command center.
              </p>

              <div className="flex space-x-8">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                    <IconBuildingSkyscraper className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold text-xl">140+</h4>
                    <p className="text-slate-400 text-sm">Active Schools</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                    <IconUsers className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold text-xl">4.8k+</h4>
                    <p className="text-slate-400 text-sm">Total Users</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2 text-slate-500 text-sm font-medium">
              <IconShieldCheck className="w-5 h-5 text-emerald-500" />
              <span>End-to-end encrypted infrastructure</span>
            </div>
          </div>
        </div>

        {/* Right Panel - Login Form */}
        <div className="w-full lg:w-[45%] bg-white flex items-center justify-center p-8 sm:p-16 relative">
          <div className="absolute top-8 left-8 lg:hidden flex items-center space-x-2">
            <Image src="/logo.png" alt="PuzzlePRO" width={48} height={48} className="object-contain" priority />
            <span className="font-bold text-slate-900">PuzzlePRO</span>
          </div>

          <div className="w-full max-w-md">
            <div className="mb-10 text-center lg:text-left">
              <h2 className="text-3xl font-bold text-slate-900 tracking-tight mb-2">Welcome Back</h2>
              <p className="text-slate-500 font-medium">Enter your credentials or 8-digit student code to continue.</p>
            </div>

            {authError && (
              <div className="mb-6 bg-red-50 text-red-700 text-xs font-medium p-3.5 rounded-2xl border border-red-200 flex items-center gap-2">
                <IconAlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {mfaPendingUserId ? (
              <form onSubmit={handleMfaVerify} className="space-y-6">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">6-Digit Authenticator Code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                    className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-full text-slate-900 font-mono text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-600"
                    placeholder="123456"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full flex justify-center items-center py-3.5 px-4 border border-transparent rounded-full shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-all disabled:opacity-70"
                >
                  {isLoggingIn ? <IconLoader2 className="w-5 h-5 animate-spin" /> : 'Verify & Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">Email or 8-Digit Student Code</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <IconMail className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="text"
                      required
                      value={loginEmail}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        setAuthError('');
                      }}
                      className="block w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-full text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                      placeholder="name@school.edu or 84920193"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-semibold text-slate-700">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(loginEmail);
                        setResetStep(1);
                        setResetMsg(null);
                        setShowForgotModal(true);
                      }}
                      className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <IconLock className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setAuthError('');
                      }}
                      className="block w-full pl-11 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-full text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showLoginPassword ? <IconEyeOff className="h-5 w-5" /> : <IconEye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full flex justify-center items-center py-3.5 px-4 border border-transparent rounded-full shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 transition-all disabled:opacity-70 disabled:cursor-not-allowed group"
                >
                  {isLoggingIn ? (
                    <IconLoader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      Sign in to Dashboard
                      <IconArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="mt-6 text-center">
              <p className="text-sm font-medium text-slate-600">
                Don&apos;t have an account?{' '}
                <a href="https://www.resultspro.ng/onboard" className="text-blue-600 hover:text-blue-700 font-bold hover:underline">
                  Sign up
                </a>
              </p>
            </div>

            <div className="mt-8 text-center">
              <p className="text-xs text-slate-400 font-medium">
                Protected by reCAPTCHA and subject to the ResultsPRO{' '}
                <a href="https://www.resultspro.ng/privacy" className="text-slate-600 hover:underline">Privacy Policy</a> and{' '}
                <a href="https://www.resultspro.ng/terms" className="text-slate-600 hover:underline">Terms of Service</a>.
              </p>
            </div>
          </div>
        </div>

        {/* FORGOT PASSWORD MODAL */}
        {showForgotModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 relative animate-scale-in text-slate-900">
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg transition"
              >
                ✕
              </button>

              <div className="flex items-center space-x-3 mb-4">
                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                  <IconShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Reset Account Password</h3>
                  <p className="text-xs text-slate-500">Receive a 6-digit OTP code to verify and reset password</p>
                </div>
              </div>

              {resetMsg && (
                <div className={`p-3 rounded-xl text-xs flex items-center space-x-2 mb-4 ${
                  resetMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  {resetMsg.type === 'success' ? <IconCheck className="w-4 h-4 shrink-0" /> : <IconAlertCircle className="w-4 h-4 shrink-0" />}
                  <span>{resetMsg.text}</span>
                </div>
              )}

              {resetStep === 1 ? (
                <form onSubmit={handleSendResetCode} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">Account Contact Email</label>
                    <input
                      type="email"
                      placeholder="admin@stemexplorers.edu"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="flex space-x-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(false)}
                      className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-medium rounded-xl text-xs hover:bg-slate-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={resetLoading}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs shadow-sm transition flex items-center justify-center space-x-1.5"
                    >
                      {resetLoading ? <span>Sending...</span> : <span>Send Reset Code</span>}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleConfirmResetPassword} className="space-y-4">
                  {demoResetCode && (
                    <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-xl text-[11px] text-sky-800 flex items-center justify-between">
                      <span>Password Reset Code:</span>
                      <span className="font-mono font-bold text-sky-900 tracking-wider text-xs">{demoResetCode}</span>
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">6-Digit Reset Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="e.g. 928173"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-center text-base font-mono tracking-widest text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">New Account Password</label>
                    <div className="relative">
                      <input
                        type={showNewResetPassword ? 'text' : 'password'}
                        placeholder="Enter new password"
                        value={newResetPassword}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewResetPassword((prev) => !prev)}
                        aria-label={showNewResetPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showNewResetPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex space-x-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setResetStep(1)}
                      className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-medium rounded-xl text-xs hover:bg-slate-50 transition"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={resetLoading}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs shadow-sm transition flex items-center justify-center space-x-1.5"
                    >
                      {resetLoading ? <span>Resetting...</span> : <span>Update Password</span>}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // AUTHENTICATED DASHBOARD
  // ==========================================
  const filteredOrgs = organisations.filter(
    (o) =>
      o.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.contactEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.contactPhone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (o.groups && o.groups.some((g) => g.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  const filteredUsers = usersList.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.studentCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.groupName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.organisationName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesOrg = userOrgFilter === 'ALL' || u.organisationId === userOrgFilter;
    const matchesGroup = userGroupFilter === 'ALL' || u.groupName === userGroupFilter;

    return matchesSearch && matchesOrg && matchesGroup;
  });

  const filteredSubs = subscriptionsList.filter(
    (s) =>
      (s.organisationName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.userEmail || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.planName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalOrgPages = Math.ceil(filteredOrgs.length / itemsPerPage) || 1;
  const orgStartIndex = (orgPage - 1) * itemsPerPage;
  const paginatedOrgs = filteredOrgs.slice(orgStartIndex, orgStartIndex + itemsPerPage);

  const totalUserPages = Math.ceil(filteredUsers.length / itemsPerPage) || 1;
  const userStartIndex = (userPage - 1) * itemsPerPage;
  const paginatedUsers = filteredUsers.slice(userStartIndex, userStartIndex + itemsPerPage);

  const totalSubPages = Math.ceil(filteredSubs.length / itemsPerPage) || 1;
  const subStartIndex = (subPage - 1) * itemsPerPage;
  const paginatedSubs = filteredSubs.slice(subStartIndex, subStartIndex + itemsPerPage);

  const adminMenuItems: DashboardMenuItem[] = [
    {
      key: 'organisations',
      label: 'Schools & Families',
      icon: <IconBuildingSkyscraper className="w-6 h-6" />,
      onClick: () => handleTabChange('organisations'),
    },
    {
      key: 'users',
      label: 'User & Worlds',
      icon: <IconUsers className="w-6 h-6" />,
      onClick: () => handleTabChange('users'),
    },
    {
      key: 'subscriptions',
      label: 'Subscriptions',
      icon: <IconCreditCard className="w-6 h-6" />,
      onClick: () => handleTabChange('subscriptions'),
    },
    {
      key: 'schools',
      label: 'School Console',
      icon: <IconSchool className="w-6 h-6" />,
      href: '/schools',
    },
    {
      key: 'families',
      label: 'Family Portal',
      icon: <IconCrown className="w-6 h-6" />,
      href: '/families',
    },
  ];

  const activeModuleTitle =
    activeTab === 'organisations'
      ? 'Schools & Families'
      : activeTab === 'users'
        ? 'User & Worlds'
        : 'Subscriptions';

  const monetizedCount = organisations.filter((o) => o.googleAdsEnabled).length;
  const monetizedPct =
    organisations.length > 0 ? Math.round((monetizedCount / organisations.length) * 100) : 0;

  return (
    <PuzzleProDashboardLayout
      portalName="Admin"
      portalSubtitle="Platform Administration"
      userName="Platform Admin"
      userEmail="admin@puzzlepro.com"
      userAvatar="/images/character1.jpg"
      menuItems={adminMenuItems}
      activeMenuKey={activeTab}
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search schools, students, 8-digit codes, or plans..."
      onLogout={handleLogout}
    >
      {/* Top Animated Loading Progress Bar */}
      {isLoadingModule && (
        <div className="h-1 bg-blue-200/60 overflow-hidden fixed top-0 left-0 right-0 z-50">
          <div className="h-full bg-[#146ef5] animate-top-bar" />
        </div>
      )}

      <MotionRise>
        {/* Header (matching tutorspro dashboard header) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 mt-2 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Welcome back, Admin.
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Platform Workspace • {organisations.length} organisations, {usersList.length} enrolled students &amp; {subscriptionsList.length} paid plans
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {[
              { key: 'organisations' as const, label: 'Schools & Families' },
              { key: 'users' as const, label: 'Users & Worlds' },
              { key: 'subscriptions' as const, label: 'Subscriptions' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`text-sm font-semibold px-5 py-2.5 rounded-full transition-colors cursor-pointer ${
                  activeTab === tab.key
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 shadow-sm'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Top Metric Cards (tutorspro 4-card aspect-square grid) */}
        <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {/* Card 1: Hero Accent */}
          <div className="bg-gradient-to-br from-[#146ef5] to-[#0a2e70] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-white/10 rounded-full filter blur-[3rem] opacity-60" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-xl font-medium text-white/90">Organisations</h3>
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
                <IconBuildingSkyscraper className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <div className="flex items-baseline gap-2">
                <h2 className="text-5xl font-bold tracking-tight text-white">{organisations.length}</h2>
                <span className="text-white/80 font-medium">Active</span>
              </div>
              <p className="text-sm text-white/75 mt-2 font-medium">
                {monetizedCount} monetized via Google Ads
              </p>
            </div>
          </div>

          {/* Card 2: Ad Coverage / Active Codes */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Enrolled Students</h3>
              <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <IconUsers className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{usersList.length}</h2>
              <div className="w-full bg-gray-100 rounded-full h-2 mt-4 mb-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(monetizedPct || 100, 100)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 font-medium">8-digit access codes active</p>
            </div>
          </div>

          {/* Card 3: Paid Subscriptions */}
          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col justify-between aspect-square hover:-translate-y-1 transition-transform group">
            <div className="flex justify-between items-start">
              <h3 className="text-lg font-medium text-gray-500">Subscriptions</h3>
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <IconCreditCard className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">{subscriptionsList.length}</h2>
              <p className="text-xs text-gray-500 font-medium mt-3">Active enterprise accounts</p>
            </div>
          </div>

          {/* Card 4: Dark Feature Card */}
          <div className="bg-[#0B1021] rounded-[1.5rem] p-6 shadow-sm flex flex-col justify-between aspect-square relative overflow-hidden group hover:-translate-y-1 transition-transform">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full filter blur-[2rem]" />
            <div className="flex justify-between items-start z-10">
              <h3 className="text-lg font-medium text-blue-200">Active View</h3>
              <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
                <IconShieldCheck className="w-5 h-5" strokeWidth={2} />
              </div>
            </div>
            <div className="z-10">
              <h4 className="text-xl font-bold text-white mb-1 truncate">{activeModuleTitle}</h4>
              <p className="text-sm text-slate-400 mb-4 truncate">
                RBAC, embed tokens &amp; world assignment
              </p>
              <div className="inline-flex items-center gap-2 bg-blue-500/20 border border-blue-500/30 text-blue-300 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider">
                PLATFORM ADMIN
              </div>
            </div>
          </div>
        </MotionStagger>

        {/* MODULE 1: SCHOOLS & FAMILIES */}
        {activeTab === 'organisations' && (
          <MotionRise delay={0.12} className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
              <div>
                <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Schools &amp; Families
                </span>
                <p className="text-xs text-gray-500 mt-2">
                  Create schools &amp; family accounts, manage contact emails &amp; phone numbers, assign tied groups, generate iFrame embed tokens, and toggle Google Ads.
                </p>
              </div>

              <button
                onClick={() => {
                  setEditingOrg(null);
                  setOrgForm({ name: '', domain: '', contactEmail: '', contactPhone: '', googleAdsEnabled: true, groupsText: 'Default Group A' });
                  setIsOrgModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-sm shadow-blue-600/20 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
              >
                <IconPlus className="w-4 h-4" />
                <span>Add School / Family</span>
              </button>
            </div>

            {/* Roster Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                    <th className="py-3 px-3">School / Family Name</th>
                    <th className="py-3 px-3">Domain</th>
                    <th className="py-3 px-3">Contact Details</th>
                    <th className="py-3 px-3">Tied Groups / Classes</th>
                    <th className="py-3 px-3">Unique Embed Token</th>
                    <th className="py-3 px-3">Google Ads</th>
                    <th className="py-3 px-3">Students</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-normal text-slate-700">
                  {paginatedOrgs.map((org, index) => (
                    <tr
                      key={org.id}
                      className="hover:bg-slate-50/80 transition-colors animate-fade-in-up"
                      style={{ animationDelay: `${index * 40}ms` }}
                    >
                      <td className="py-3.5 px-3 font-normal text-slate-900">{org.name}</td>
                      <td className="py-3.5 px-3 text-slate-500 font-mono text-[11px]">{org.domain}</td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col space-y-0.5 text-[11px]">
                          <span className="flex items-center space-x-1 text-slate-700 font-normal">
                            <IconMail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{org.contactEmail || org.contact_email || '—'}</span>
                          </span>
                          <span className="flex items-center space-x-1 text-slate-500 font-mono">
                            <IconPhone className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{org.contactPhone || org.contact_phone || '—'}</span>
                          </span>
                        </div>
                      </td>
                      {/* Tied Groups & Centres Badges */}
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col gap-1.5 max-w-[220px]">
                          {org.centres && org.centres.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {org.centres.map((ctr) => (
                                <span
                                  key={ctr.id}
                                  className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg text-[10px] font-medium flex items-center gap-1"
                                >
                                  <IconMapPin className="w-3 h-3 shrink-0" />
                                  <span>{ctr.name}</span>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1">
                            {org.groups && org.groups.length > 0 ? (
                              org.groups.map((grp) => (
                                <span
                                  key={grp}
                                  className="bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-lg text-[10px] font-normal"
                                >
                                  {grp}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400 text-[11px]">No groups assigned</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center space-x-2">
                          <span className="bg-slate-100 border border-slate-200 text-slate-800 font-mono text-[11px] px-2 py-0.5 rounded-lg font-normal">
                            {org.token}
                          </span>
                          <button
                            onClick={() => copyEmbedCode(org)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                            title="Copy iFrame Embed Code"
                          >
                            {copiedTokenId === org.id ? (
                              <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <IconCopy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        {/* Animated iOS Style Sliding Toggle */}
                        <div
                          onClick={() => toggleGoogleAds(org.id)}
                          className="flex items-center space-x-2.5 cursor-pointer group select-none"
                          title="Toggle Google Ads Monetization"
                        >
                          <div
                            className={`w-10 h-5.5 flex items-center rounded-full p-0.5 transition-colors duration-300 ease-in-out ${
                              org.googleAdsEnabled ? 'bg-emerald-500 shadow-xs' : 'bg-slate-300'
                            }`}
                          >
                            <div
                              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${
                                org.googleAdsEnabled ? 'translate-x-4.5' : 'translate-x-0'
                              }`}
                            />
                          </div>
                          <span className={`text-[11px] font-normal transition-colors duration-200 ${org.googleAdsEnabled ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {org.googleAdsEnabled ? 'Ads ON' : 'Ads OFF'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-normal text-slate-800">{org.activeStudents}</td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => setEmbedModalOrg(org)}
                            className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-normal flex items-center space-x-1 cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95"
                          >
                            <IconCode className="w-3.5 h-3.5" />
                            <span>iFrame Snippet</span>
                          </button>
                          <button
                            onClick={() => {
                              setEditingOrg(org);
                              setOrgForm({
                                name: org.name,
                                domain: org.domain,
                                contactEmail: org.contactEmail,
                                contactPhone: org.contactPhone,
                                googleAdsEnabled: org.googleAdsEnabled,
                                groupsText: (org.groups || []).join(', '),
                              });
                              setIsOrgModalOpen(true);
                            }}
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                            title="Edit School / Family & Groups"
                          >
                            <IconEdit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteOrg(org.id)}
                            className="p-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                            title="Delete School / Family"
                          >
                            <IconTrash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredOrgs.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400 text-xs font-normal animate-fade-in-up">
                        No schools or families found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-150 pt-4 mt-1 gap-3">
              <span className="text-[11px] text-slate-500 font-normal">
                Showing {filteredOrgs.length > 0 ? orgStartIndex + 1 : 0} to {Math.min(orgStartIndex + itemsPerPage, filteredOrgs.length)} of {filteredOrgs.length} accounts
              </span>
              <div className="flex items-center space-x-1.5">
                <button
                  disabled={orgPage === 1}
                  onClick={() => setOrgPage((prev) => Math.max(prev - 1, 1))}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-xs font-normal cursor-pointer transition-all duration-150 active:scale-95"
                >
                  Previous
                </button>
                <span className="text-xs font-normal text-slate-700 px-2">
                  Page {orgPage} of {totalOrgPages}
                </span>
                <button
                  disabled={orgPage >= totalOrgPages}
                  onClick={() => setOrgPage((prev) => Math.min(prev + 1, totalOrgPages))}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-xs font-normal cursor-pointer transition-all duration-150 active:scale-95"
                >
                  Next
                </button>
              </div>
            </div>
          </MotionRise>
        )}

        {/* MODULE 2: USER & WORLD ASSIGNMENT MANAGEMENT */}
        {activeTab === 'users' && (
          <MotionRise className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
              <div>
                <span className="bg-purple-50 text-purple-600 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  User &amp; World Assignment
                </span>
                <p className="text-xs text-gray-500 mt-2">
                  Manage student 8-digit access codes, view groups/classes tied specifically to their school or family, and assign Learning Worlds.
                </p>
              </div>

              <button
                onClick={() => {
                  const defaultOrg = organisations[0];
                  setEditingUser(null);
                  setUserForm({
                    name: '',
                    avatar: AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)],
                    studentCode: generate8DigitCode(),
                    role: 'student',
                    organisationId: defaultOrg?.id || '',
                    groupName: defaultOrg?.groups[0] || 'Default Group A',
                    customGroupName: '',
                    assignedWorldId: 1,
                  });
                  setIsUserModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-sm shadow-blue-600/20 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
              >
                <IconPlus className="w-4 h-4" />
                <span>Add Student / User</span>
              </button>
            </div>

            {/* School/Family & Tied Group Dropdown Filters */}
            <div className="flex flex-wrap items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <span className="text-xs font-normal text-slate-500 uppercase tracking-wider text-[10px] flex items-center space-x-1">
                <IconFilter className="w-3.5 h-3.5 text-slate-400" />
                <span>Filter By:</span>
              </span>

              {/* School / Family Dropdown */}
              <div className="flex items-center space-x-2">
                <label className="text-xs font-normal text-slate-700">School / Family:</label>
                <select
                  value={userOrgFilter}
                  onChange={(e) => handleOrgFilterChange(e.target.value)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-normal text-slate-800 outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-xs transition-all duration-200"
                >
                  <option value="ALL">All Schools & Families ({organisations.length})</option>
                  {organisations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tied Groups Dropdown (Updates dynamically when School/Family changes) */}
              <div className="flex items-center space-x-2">
                <label className="text-xs font-normal text-slate-700">Group / Class:</label>
                <select
                  value={userGroupFilter}
                  onChange={(e) => setUserGroupFilter(e.target.value)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-normal text-slate-800 outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-xs transition-all duration-200"
                >
                  <option value="ALL">
                    {userOrgFilter === 'ALL'
                      ? `All Groups (${availableGroupsForFilter.length})`
                      : `All Groups in ${selectedOrgObj?.name || 'Account'} (${availableGroupsForFilter.length})`}
                  </option>
                  {availableGroupsForFilter.map((grp) => (
                    <option key={grp} value={grp}>
                      {grp}
                    </option>
                  ))}
                </select>
              </div>

              {(userOrgFilter !== 'ALL' || userGroupFilter !== 'ALL') && (
                <button
                  onClick={() => {
                    setUserOrgFilter('ALL');
                    setUserGroupFilter('ALL');
                  }}
                  className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-[11px] font-normal transition-all duration-150 active:scale-95 cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>

            {/* User Roster Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">8-Digit Access Code</th>
                    <th className="py-3 px-3">School / Family</th>
                    <th className="py-3 px-3">Tied Group / Class</th>
                    <th className="py-3 px-3">Assigned World</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-normal text-slate-700">
                  {paginatedUsers.map((usr, index) => (
                    <tr
                      key={usr.id}
                      className="hover:bg-slate-50/80 transition-colors animate-fade-in-up"
                      style={{ animationDelay: `${index * 40}ms` }}
                    >
                      <td className="py-3.5 px-3 text-slate-900">
                        <div className="flex items-center space-x-2.5">
                          {/* Student Character Avatar */}
                          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 relative shrink-0 overflow-hidden shadow-xs transition-transform hover:scale-110">
                            <Image
                              src={getCharacterAvatarUrl(usr.avatar)}
                              alt={usr.name}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <span className="font-normal text-slate-900">{usr.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center space-x-2">
                          <span className="bg-amber-100/80 border border-amber-300 text-amber-950 font-mono text-xs px-2.5 py-1 rounded-xl font-normal tracking-widest shadow-xs">
                            {usr.studentCode}
                          </span>
                          <button
                            onClick={() => copyStudentCode(usr.id, usr.studentCode)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                            title="Copy 8-Digit Access Code"
                          >
                            {copiedStudentCodeId === usr.id ? (
                              <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <IconCopy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-slate-700 font-normal">{usr.organisationName}</td>
                      <td className="py-3.5 px-3">
                        <span className="bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-lg text-[11px] font-normal">
                          {usr.groupName}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        {/* Assign World Dropdown */}
                        <select
                          value={usr.assignedWorldId}
                          onChange={(e) => handleAssignWorld(usr.id, parseInt(e.target.value))}
                          className="px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-950 font-normal rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-xs transition-all duration-200"
                        >
                          <option value={1}>World 1 (Monkey Explorers)</option>
                          <option value={2}>World 2 (HTML Architects)</option>
                          <option value={3}>World 3 (CSS Stylists)</option>
                          <option value={4}>World 4 (JS Logic Wizards)</option>
                          <option value={5}>World 5 (Python Masters)</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="uppercase text-[10px] font-normal px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                          {usr.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => {
                              setEditingUser(usr);
                              setUserForm({
                                name: usr.name,
                                avatar: usr.avatar || AVATAR_OPTIONS[0],
                                studentCode: usr.studentCode,
                                role: usr.role,
                                organisationId: usr.organisationId,
                                groupName: usr.groupName,
                                customGroupName: '',
                                assignedWorldId: usr.assignedWorldId,
                              });
                              setIsUserModalOpen(true);
                            }}
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                            title="Edit Student"
                          >
                            <IconEdit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(usr.id)}
                            className="p-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                            title="Delete Student"
                          >
                            <IconTrash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 text-xs font-normal animate-fade-in-up">
                        No student users found matching filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-150 pt-4 mt-1 gap-3">
              <span className="text-[11px] text-slate-500 font-normal">
                Showing {filteredUsers.length > 0 ? userStartIndex + 1 : 0} to {Math.min(userStartIndex + itemsPerPage, filteredUsers.length)} of {filteredUsers.length} students
              </span>
              <div className="flex items-center space-x-1.5">
                <button
                  disabled={userPage === 1}
                  onClick={() => setUserPage((prev) => Math.max(prev - 1, 1))}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-xs font-normal cursor-pointer transition-all duration-150 active:scale-95"
                >
                  Previous
                </button>
                <span className="text-xs font-normal text-slate-700 px-2">
                  Page {userPage} of {totalUserPages}
                </span>
                <button
                  disabled={userPage >= totalUserPages}
                  onClick={() => setUserPage((prev) => Math.min(prev + 1, totalUserPages))}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-xs font-normal cursor-pointer transition-all duration-150 active:scale-95"
                >
                  Next
                </button>
              </div>
            </div>
          </MotionRise>
        )}

        {/* MODULE 3: SUBSCRIPTION MANAGEMENT */}
        {activeTab === 'subscriptions' && (
          <MotionRise className="bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
              <div>
                <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Subscription Management
                </span>
                <p className="text-xs text-gray-500 mt-2">
                  Manage paid users, seat licenses, renewal cycles, and enterprise accounts.
                </p>
              </div>

              <button
                onClick={() => {
                  setSubForm({
                    organisationName: organisations[0]?.name || 'STEM Explorers Academy',
                    userEmail: 'admin@stemexplorers.edu',
                    planName: 'School Enterprise',
                    seats: 100,
                    price: '$299/mo',
                    renewalDate: '2027-01-01',
                  });
                  setIsSubModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-sm shadow-blue-600/20 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
              >
                <IconPlus className="w-4 h-4" />
                <span>Add Paid Subscription</span>
              </button>
            </div>

            {/* Subscriptions Roster Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                    <th className="py-3 px-3">School / Family / Account</th>
                    <th className="py-3 px-3">User Email</th>
                    <th className="py-3 px-3">Plan Type</th>
                    <th className="py-3 px-3">Seats</th>
                    <th className="py-3 px-3">Price</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Renewal Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-normal text-slate-700">
                  {paginatedSubs.map((sub, index) => (
                    <tr
                      key={sub.id}
                      className="hover:bg-slate-50/80 transition-colors animate-fade-in-up"
                      style={{ animationDelay: `${index * 40}ms` }}
                    >
                      <td className="py-3.5 px-3 font-normal text-slate-900">{sub.organisationName}</td>
                      <td className="py-3.5 px-3 text-slate-500">{sub.userEmail}</td>
                      <td className="py-3.5 px-3">
                        <span className="bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-lg text-[11px] font-normal flex items-center space-x-1 w-fit">
                          <IconCrown className="w-3 h-3 text-amber-600" />
                          <span>{sub.planName}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-normal text-slate-800">{sub.seats} Seats</td>
                      <td className="py-3.5 px-3 font-normal text-emerald-700">{sub.price}</td>
                      <td className="py-3.5 px-3">
                        <span className="uppercase text-[10px] font-normal px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-500 font-mono text-[11px]">{sub.renewalDate}</td>
                    </tr>
                  ))}
                  {filteredSubs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 text-xs font-normal animate-fade-in-up">
                        No active subscriptions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-150 pt-4 mt-1 gap-3">
              <span className="text-[11px] text-slate-500 font-normal">
                Showing {filteredSubs.length > 0 ? subStartIndex + 1 : 0} to {Math.min(subStartIndex + itemsPerPage, filteredSubs.length)} of {filteredSubs.length} subscriptions
              </span>
              <div className="flex items-center space-x-1.5">
                <button
                  disabled={subPage === 1}
                  onClick={() => setSubPage((prev) => Math.max(prev - 1, 1))}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-xs font-normal cursor-pointer transition-all duration-150 active:scale-95"
                >
                  Previous
                </button>
                <span className="text-xs font-normal text-slate-700 px-2">
                  Page {subPage} of {totalSubPages}
                </span>
                <button
                  disabled={subPage >= totalSubPages}
                  onClick={() => setSubPage((prev) => Math.min(prev + 1, totalSubPages))}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-xs font-normal cursor-pointer transition-all duration-150 active:scale-95"
                >
                  Next
                </button>
              </div>
            </div>
          </MotionRise>
        )}
      </MotionRise>

      {/* MODAL 1: iFrame Embed Code Viewer Modal */}
      {embedModalOrg && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 flex flex-col gap-4 animate-fade-in-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-150">
              <div className="flex items-center space-x-2">
                <IconCode className="w-5 h-5 text-amber-500" />
                <h3 className="font-medium text-slate-900 text-base">iFrame Embed Code</h3>
              </div>
              <button
                onClick={() => setEmbedModalOrg(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer"
              >
                <IconX className="w-4 h-4" />
              </button>
            </div>

            <div>
              <p className="text-xs text-slate-600 font-normal mb-2">
                Embed PuzzlePro into <span className="font-normal text-slate-900">{embedModalOrg.name}</span>'s portal using their unique token:
              </p>
              <div className="bg-slate-900 text-slate-100 p-4 rounded-2xl font-mono text-xs overflow-x-auto relative border border-slate-800">
                <code>{`<iframe src="https://games.resultspro.ng/embed?org_token=${embedModalOrg.token}" width="100%" height="750px" frameborder="0" allowfullscreen></iframe>`}</code>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => handleRegenerateEmbedToken(embedModalOrg)}
                disabled={isRotatingEmbedToken}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-normal text-xs flex items-center space-x-1.5 border border-slate-200 transition cursor-pointer disabled:opacity-50"
              >
                <IconRefresh className={`w-4 h-4 ${isRotatingEmbedToken ? 'animate-spin' : ''}`} />
                <span>{isRotatingEmbedToken ? 'Generating...' : 'Regenerate Signed Token'}</span>
              </button>
              <button
                onClick={() => copyEmbedCode(embedModalOrg)}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-normal text-xs flex items-center space-x-1.5 border border-amber-500 shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-95 cursor-pointer"
              >
                {copiedTokenId === embedModalOrg.id ? (
                  <>
                    <IconCheck className="w-4 h-4 text-slate-950" />
                    <span>Copied Code!</span>
                  </>
                ) : (
                  <>
                    <IconCopy className="w-4 h-4" />
                    <span>Copy iFrame Code</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add/Edit School/Family Modal (with Tied Groups Input) */}
      {isOrgModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 flex flex-col gap-4 animate-fade-in-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-150">
              <h3 className="font-medium text-slate-900 text-base">
                {editingOrg ? 'Edit School / Family & Tied Groups' : 'Add New School / Family'}
              </h3>
              <button
                onClick={() => setIsOrgModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer"
              >
                <IconX className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrg} className="flex flex-col gap-4">
              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                  School / Family Name
                </label>
                <input
                  type="text"
                  placeholder="STEM Explorers Academy"
                  value={orgForm.name}
                  onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">Domain</label>
                <input
                  type="text"
                  placeholder="stemexplorers.edu"
                  value={orgForm.domain}
                  onChange={(e) => setOrgForm({ ...orgForm, domain: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* Tied Groups Input */}
              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                  Tied Groups / Classes (Comma Separated)
                </label>
                <input
                  type="text"
                  placeholder="Grade 5 Coding Class, Senior Coders Club, STEM Lab 1"
                  value={orgForm.groupsText}
                  onChange={(e) => setOrgForm({ ...orgForm, groupsText: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-purple-50/60 border border-purple-200 rounded-xl text-xs font-normal text-purple-950 focus:ring-2 focus:ring-purple-500 outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">Separate multiple groups with commas. These groups belong exclusively to this School or Family.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    placeholder="admin@stemexplorers.edu"
                    value={orgForm.contactEmail}
                    onChange={(e) => setOrgForm({ ...orgForm, contactEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="+1 (555) 234-5678"
                    value={orgForm.contactPhone}
                    onChange={(e) => setOrgForm({ ...orgForm, contactPhone: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <input
                  type="checkbox"
                  id="googleAdsToggle"
                  checked={orgForm.googleAdsEnabled}
                  onChange={(e) => setOrgForm({ ...orgForm, googleAdsEnabled: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
                <label htmlFor="googleAdsToggle" className="text-xs font-normal text-slate-800 cursor-pointer">
                  Enable Google Ads Monetization for this Account
                </label>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsOrgModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 font-normal rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-normal rounded-xl text-xs shadow-sm border border-amber-500 cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-95"
                >
                  {editingOrg ? 'Save Changes' : 'Create School / Family'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Add/Edit User Modal (with School/Family-Tied Group Selection) */}
      {isUserModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 flex flex-col gap-4 animate-fade-in-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-150">
              <h3 className="font-medium text-slate-900 text-base">
                {editingUser ? 'Edit Student & World Assignment' : 'Add New Student / User'}
              </h3>
              <button
                onClick={() => setIsUserModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer"
              >
                <IconX className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="flex flex-col gap-4">
              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">Student Name</label>
                <input
                  type="text"
                  placeholder="Alex Johnson"
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* Character Avatar Picker */}
              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1.5">
                  Select Character Avatar
                </label>
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
                  {AVATAR_OPTIONS.map((avatarPath) => (
                    <button
                      key={avatarPath}
                      type="button"
                      onClick={() => setUserForm({ ...userForm, avatar: avatarPath })}
                      className={`w-9 h-9 rounded-full relative shrink-0 overflow-hidden border-2 transition-all duration-200 cursor-pointer ${
                        userForm.avatar === avatarPath
                          ? 'border-amber-500 scale-110 shadow-sm ring-2 ring-amber-400/30'
                          : 'border-transparent opacity-70 hover:opacity-100 hover:scale-105'
                      }`}
                    >
                      <Image src={getCharacterAvatarUrl(avatarPath)} alt="Character Avatar" fill className="object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-normal text-slate-500 uppercase">
                    8-Digit Access Code
                  </label>
                  <button
                    type="button"
                    onClick={() => setUserForm({ ...userForm, studentCode: generate8DigitCode() })}
                    className="text-[10px] font-normal text-amber-700 hover:text-amber-800 flex items-center space-x-1 cursor-pointer transition-transform hover:scale-105"
                  >
                    <IconRefresh className="w-3 h-3" />
                    <span>Auto Generate Code</span>
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={8}
                  placeholder="83920193"
                  value={userForm.studentCode}
                  onChange={(e) => setUserForm({ ...userForm, studentCode: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 bg-amber-50 border border-amber-300 rounded-xl text-xs font-mono font-normal text-amber-950 tracking-widest focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* School/Family and Dynamic Tied Group Selection */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                    School / Family
                  </label>
                  <select
                    value={userForm.organisationId}
                    onChange={(e) => {
                      const newOrgId = e.target.value;
                      const newOrgObj = organisations.find((o) => o.id === newOrgId);
                      setUserForm({
                        ...userForm,
                        organisationId: newOrgId,
                        groupName: newOrgObj?.groups[0] || 'Default Group A',
                      });
                    }}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 outline-none"
                  >
                    {organisations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                    Group / Class (Tied to Account)
                  </label>
                  <select
                    value={userForm.groupName}
                    onChange={(e) => setUserForm({ ...userForm, groupName: e.target.value })}
                    className="w-full px-3 py-2.5 bg-purple-50/60 border border-purple-200 text-purple-950 font-normal rounded-xl text-xs outline-none"
                  >
                    {modalGroups.map((grp) => (
                      <option key={grp} value={grp}>
                        {grp}
                      </option>
                    ))}
                    <option value="__NEW_CUSTOM_GROUP__">+ Create New Group for Account</option>
                  </select>
                </div>
              </div>

              {/* Custom Group Name Input if selected */}
              {userForm.groupName === '__NEW_CUSTOM_GROUP__' && (
                <div>
                  <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                    New Group Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter new group name (e.g. Science Class 6B)"
                    value={userForm.customGroupName}
                    onChange={(e) => setUserForm({ ...userForm, customGroupName: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 bg-purple-50 border border-purple-300 rounded-xl text-xs font-normal text-purple-950 outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                  Assigned World
                </label>
                <select
                  value={userForm.assignedWorldId}
                  onChange={(e) => setUserForm({ ...userForm, assignedWorldId: parseInt(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-amber-50 border border-amber-300 font-normal text-amber-950 rounded-xl text-xs outline-none"
                >
                  <option value={1}>World 1 (Monkey Explorers)</option>
                  <option value={2}>World 2 (HTML Architects)</option>
                  <option value={3}>World 3 (CSS Stylists)</option>
                  <option value={4}>World 4 (JS Logic Wizards)</option>
                  <option value={5}>World 5 (Python Masters)</option>
                </select>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 font-normal rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-normal rounded-xl text-xs shadow-sm border border-amber-500 cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-95"
                >
                  {editingUser ? 'Save Changes' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Add Subscription Modal */}
      {isSubModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 flex flex-col gap-4 animate-fade-in-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-150">
              <h3 className="font-medium text-slate-900 text-base">Add Paid Subscription</h3>
              <button
                onClick={() => setIsSubModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer"
              >
                <IconX className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSubscription} className="flex flex-col gap-4">
              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">
                  School / Family Name
                </label>
                <input
                  type="text"
                  placeholder="STEM Explorers Academy"
                  value={subForm.organisationName}
                  onChange={(e) => setSubForm({ ...subForm, organisationName: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">User Email</label>
                <input
                  type="email"
                  placeholder="admin@stemexplorers.edu"
                  value={subForm.userEmail}
                  onChange={(e) => setSubForm({ ...subForm, userEmail: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">Plan</label>
                  <select
                    value={subForm.planName}
                    onChange={(e) => setSubForm({ ...subForm, planName: e.target.value as any })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 outline-none"
                  >
                    <option value="Free Starter">Free Starter</option>
                    <option value="Pro Explorer">Pro Explorer</option>
                    <option value="School Enterprise">School Enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-normal text-slate-500 uppercase mb-1">Seats</label>
                  <input
                    type="number"
                    value={subForm.seats}
                    onChange={(e) => setSubForm({ ...subForm, seats: parseInt(e.target.value) || 1 })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-normal text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSubModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 font-normal rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-normal rounded-xl text-xs shadow-sm border border-amber-500 cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-95"
                >
                  Create Subscription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PuzzleProDashboardLayout>
  );
}
