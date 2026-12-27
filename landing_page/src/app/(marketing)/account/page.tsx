'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Cookies from 'js-cookie';
import {
  IconShieldCheck as ShieldCheck,
  IconShieldExclamation as ShieldAlert,
  IconUser as UserIcon,
  IconCreditCard as CreditCard,
  IconStack2 as Layers,
  IconArrowLeft as ArrowLeft,
  IconLogout as LogOut,
  IconCircleCheck as CheckCircle2,
  IconCopy as Copy,
  IconKey as KeyRound,
  IconLoader2 as Loader2,
  IconPrinter as Printer,
  IconRefresh as RefreshCw,
  IconWallet as Wallet,
  IconBuilding as Building2,
  IconMail as Mail,
  IconCamera as Camera,
  IconX as X,
} from '@tabler/icons-react';
import { useAuthStore } from '@/store/useAuthStore';
import { verifyCheckoutSession } from '@/lib/centralCheckout';
import {
  AccountOverview,
  AccountPaymentIntent,
  AccountSubscription,
  DEFAULT_CHARACTER_AVATARS,
  cancelAccountSubscription,
  changeAccountEmail,
  changeAccountPassword,
  disableAccountMFA,
  exchangeSSOCode,
  fetchAccountOverview,
  logoutAllDevices,
  resolveAccountAvatarUrl,
  sanitizeReturnToUrl,
  setupAccountMFA,
  updateAccountProfile,
  uploadAccountAvatar,
  verifyAccountMFA,
} from '@/lib/accountApi';

type TabKey = 'profile' | 'security' | 'subscriptions' | 'payments';

function formatNaira(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
  }).format((kobo || 0) / 100);
}

function AccountPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { token: storeToken, setAuth } = useAuthStore();

  const initialTab = (searchParams.get('tab') as TabKey) || 'profile';
  const [activeTab, setActiveTab] = useState<TabKey>(
    ['profile', 'security', 'subscriptions', 'payments'].includes(initialTab) ? initialTab : 'profile'
  );

  const returnTo = useMemo(() => sanitizeReturnToUrl(searchParams.get('return_to')), [searchParams]);

  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AccountOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [sex, setSex] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Email change state
  const [newEmail, setNewEmail] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  // MFA state
  const [mfaSetupData, setMfaSetupData] = useState<{ secret: string; url: string } | null>(null);
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [mfaDisableCode, setMfaDisableCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);

  // Password change state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Cancel subscription modal
  const [cancelTarget, setCancelTarget] = useState<AccountSubscription | null>(null);
  const [cancelPassword, setCancelPassword] = useState('');
  const [cancelMfaCode, setCancelMfaCode] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Payment history filter & receipt modal
  const [paymentSearch, setPaymentSearch] = useState('');
  const [receiptIntent, setReceiptIntent] = useState<AccountPaymentIntent | null>(null);
  const [verifyingRef, setVerifyingRef] = useState<string | null>(null);

  const loadOverview = useCallback(async (activeTok: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAccountOverview(activeTok);
      setOverview(data);
      setFullName(data.profile.full_name || '');
      setPhone(data.profile.phone || '');
      setSex(data.profile.sex || '');
      setDob(data.profile.date_of_birth ? data.profile.date_of_birth.slice(0, 10) : '');
      setAddress(data.profile.address || '');
      setAvatarUrl(data.profile.avatar_url || '');
    } catch (err: any) {
      if (err?.status === 401) {
        Cookies.remove('token');
        setToken(null);
        setOverview(null);
      } else {
        setError(err?.message || 'Failed to load account overview');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const ssoCode = searchParams.get('sso_code');
      if (ssoCode) {
        try {
          const data = await exchangeSSOCode(ssoCode);
          const exchangedToken = data.token || data.access_token;
          if (exchangedToken) {
            setAuth(data.user, exchangedToken);
            Cookies.set('token', exchangedToken, { expires: 7 });
            setToken(exchangedToken);
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.searchParams.delete('sso_code');
              window.history.replaceState({}, '', url.toString());
            }
            await loadOverview(exchangedToken);
            return;
          }
        } catch (err: any) {
          setBannerMsg({ type: 'error', text: err?.message || 'Single sign-on link expired. Please sign in.' });
        }
      }

      const activeTok = storeToken || Cookies.get('token') || null;
      setToken(activeTok);
      if (activeTok) {
        await loadOverview(activeTok);
      } else {
        setLoading(false);
      }
    };
    init();
  }, [searchParams, storeToken, setAuth, loadOverview]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setBannerMsg(null);
    try {
      await updateAccountProfile(token, {
        full_name: fullName,
        phone,
        sex,
        date_of_birth: dob,
        address,
        avatar_url: avatarUrl || undefined,
      });
      setBannerMsg({ type: 'success', text: 'Profile updated across your ResultsPRO & Scholars.ng account.' });
      await loadOverview(token);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to update profile' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingAvatar(true);
    setBannerMsg(null);
    try {
      const res = await uploadAccountAvatar(token, file);
      if (res.avatarUrl) {
        setAvatarUrl(res.avatarUrl);
      }
      setBannerMsg({ type: 'success', text: 'Profile picture updated.' });
      await loadOverview(token);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to upload avatar' });
    } finally {
      setUploadingAvatar(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newEmail.trim()) return;
    setSavingEmail(true);
    setBannerMsg(null);
    try {
      const res = await changeAccountEmail(token, newEmail.trim());
      setNewEmail('');
      setBannerMsg({ type: 'success', text: res.message || 'Verification sent to your new email.' });
      await loadOverview(token);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to update email' });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSetupMFA = async () => {
    if (!token) return;
    setMfaBusy(true);
    setBannerMsg(null);
    try {
      const data = await setupAccountMFA(token);
      setMfaSetupData(data);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to start MFA setup' });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleVerifyMFA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !mfaVerifyCode.trim()) return;
    setMfaBusy(true);
    setBannerMsg(null);
    try {
      await verifyAccountMFA(token, mfaVerifyCode.trim());
      setMfaSetupData(null);
      setMfaVerifyCode('');
      setBannerMsg({ type: 'success', text: 'Two-factor authentication is now enabled across all suite apps.' });
      await loadOverview(token);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Invalid MFA verification code' });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDisableMFA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !mfaDisableCode.trim()) return;
    setMfaBusy(true);
    setBannerMsg(null);
    try {
      await disableAccountMFA(token, mfaDisableCode.trim());
      setMfaDisableCode('');
      setBannerMsg({ type: 'success', text: 'Two-factor authentication has been disabled.' });
      await loadOverview(token);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Invalid MFA code' });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (newPassword !== confirmPassword) {
      setBannerMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    setSavingPassword(true);
    setBannerMsg(null);
    try {
      await changeAccountPassword(token, oldPassword, newPassword);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setBannerMsg({ type: 'success', text: 'Password updated successfully.' });
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to change password' });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogoutAll = async () => {
    if (!token) return;
    try {
      await logoutAllDevices(token);
    } catch {
      // Clear local session regardless
    }
    Cookies.remove('token');
    setToken(null);
    setOverview(null);
    router.push('/login?next=/account');
  };

  const handleConfirmCancelSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !cancelTarget) return;
    setCancelling(true);
    setBannerMsg(null);
    try {
      await cancelAccountSubscription(token, {
        subscription_id: cancelTarget.id,
        source: cancelTarget.source,
        password: cancelPassword,
        mfa_code: cancelMfaCode,
      });
      setCancelTarget(null);
      setCancelPassword('');
      setCancelMfaCode('');
      setBannerMsg({ type: 'success', text: 'Subscription cancelled.' });
      await loadOverview(token);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Cancellation failed' });
    } finally {
      setCancelling(false);
    }
  };

  const handleVerifyPendingIntent = async (reference: string) => {
    if (!token) return;
    setVerifyingRef(reference);
    try {
      await verifyCheckoutSession(reference);
      await loadOverview(token);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Verification failed' });
    } finally {
      setVerifyingRef(null);
    }
  };

  const filteredPayments = useMemo(() => {
    const items = overview?.payments || [];
    const q = paymentSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (p) =>
        p.reference.toLowerCase().includes(q) ||
        p.app_module.toLowerCase().includes(q) ||
        p.payment_type.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q)
    );
  }, [overview?.payments, paymentSearch]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center pt-24">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-sm font-medium">Loading your central account...</p>
        </div>
      </div>
    );
  }

  if (!token || !overview) {
    const loginHref = `/login?next=${encodeURIComponent(
      returnTo ? `/account?return_to=${encodeURIComponent(returnTo)}` : '/account'
    )}`;
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 pt-28 pb-16">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-5">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Central Account & Billing</h1>
          <p className="text-sm text-slate-500 mb-6">
            Sign in with your ResultsPRO or Scholars.ng account to manage MFA security, subscriptions, and payment receipts across every app.
          </p>
          {error && <p className="text-xs text-red-600 font-medium mb-4">{error}</p>}
          <Link
            href={loginHref}
            className="w-full inline-flex items-center justify-center py-3 px-6 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            Sign In to Continue
          </Link>
        </div>
      </div>
    );
  }

  const { profile, workspaces, subscriptions, wallet } = overview;
  const effectiveAvatar = resolveAccountAvatarUrl(avatarUrl || profile.avatar_url, profile.id || profile.email);

  return (
    <div className="min-h-screen bg-slate-50 pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Account Header */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={effectiveAvatar}
                alt={profile.full_name || profile.email}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_CHARACTER_AVATARS[0];
                }}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-slate-900">{profile.full_name || 'Account Holder'}</h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                    profile.mfa_enabled
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {profile.mfa_enabled ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  {profile.mfa_enabled ? 'MFA Protected' : 'MFA Not Enabled'}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">{profile.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {returnTo && (
              <a
                href={returnTo}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-700 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to App
              </a>
            )}
            <button
              onClick={() => {
                Cookies.remove('token');
                setToken(null);
                setOverview(null);
                router.push('/login?next=/account');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {bannerMsg && (
          <div
            className={`rounded-2xl px-5 py-3.5 text-sm font-medium flex items-center justify-between border ${
              bannerMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button onClick={() => setBannerMsg(null)} className="text-current opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
          {[
            { id: 'profile' as TabKey, label: 'Profile & Workspaces', icon: UserIcon },
            { id: 'security' as TabKey, label: 'Security & MFA', icon: ShieldCheck },
            { id: 'subscriptions' as TabKey, label: 'Subscriptions & Entitlements', icon: Layers },
            { id: 'payments' as TabKey, label: 'Payments, Receipts & Wallet', icon: CreditCard },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: PROFILE & WORKSPACES */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleSaveProfile} className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
              <h2 className="text-lg font-bold text-slate-900">Personal Information</h2>

              {/* Profile Avatar & Default Character Picker */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 overflow-hidden shrink-0">
                    <img
                      src={effectiveAvatar}
                      alt={fullName || profile.email}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = DEFAULT_CHARACTER_AVATARS[0];
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-sm font-semibold text-slate-900">Profile Avatar</p>
                    <p className="text-xs text-slate-500 mb-2.5">Upload a photo or pick one of the default character avatars.</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={uploadingAvatar}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAvatarPicker((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
                      >
                        {showAvatarPicker ? 'Hide Default Avatars' : 'Choose Default Avatar'}
                      </button>
                    </div>
                  </div>
                </div>

                {showAvatarPicker && (
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 pt-2 border-t border-slate-200">
                    {DEFAULT_CHARACTER_AVATARS.map((url, idx) => {
                      const selected = effectiveAvatar === url;
                      return (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setAvatarUrl(url)}
                          title={`Character ${idx + 1}`}
                          className={`aspect-square rounded-xl overflow-hidden border transition-all ${
                            selected
                              ? 'ring-2 ring-blue-600 border-blue-600 scale-105'
                              : 'border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          <img src={url} alt={`Default Avatar ${idx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Gender</label>
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Date of Birth</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>

            <div className="space-y-6">
              <form onSubmit={handleChangeEmail} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-bold">
                  <Mail className="w-4 h-4 text-blue-600" />
                  <h2>Primary Email</h2>
                </div>
                <p className="text-xs text-slate-500">Current: <span className="font-semibold text-slate-700">{profile.email}</span></p>
                <input
                  type="email"
                  required
                  placeholder="New email address"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="submit"
                  disabled={savingEmail}
                  className="w-full py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  {savingEmail ? 'Updating...' : 'Update Email'}
                </button>
              </form>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-bold">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  <h2>Linked Workspaces</h2>
                </div>
                {workspaces.length === 0 ? (
                  <p className="text-xs text-slate-500">No linked institutional workspaces yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {workspaces.map((ws) => (
                      <div key={`${ws.tenant_id}-${ws.role}`} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{ws.tenant_name || ws.slug}</p>
                          <p className="text-xs text-slate-500 capitalize">{ws.role} · {ws.subscription_tier || 'Standard'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SECURITY & MFA */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-sm text-blue-900 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <p>
                Security changes made here apply immediately across <strong>all ResultsPRO &amp; Scholars.ng applications</strong> (Scholars.ng, ResultsPRO, ClassroomPRO, TutorsPRO, PuzzlePRO, ExamsPRO, and CoursesPRO).
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* TOTP MFA Card */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Authenticator App (TOTP MFA)</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Protect sign-ins with Google Authenticator, Authy, or 1Password.</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${profile.mfa_enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                    {profile.mfa_enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>

                {!profile.mfa_enabled && !mfaSetupData && (
                  <button
                    onClick={handleSetupMFA}
                    disabled={mfaBusy}
                    className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                  >
                    {mfaBusy ? 'Generating Secret...' : 'Set Up Authenticator App'}
                  </button>
                )}

                {!profile.mfa_enabled && mfaSetupData && (
                  <form onSubmit={handleVerifyMFA} className="space-y-4 border-t border-slate-100 pt-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(mfaSetupData.url)}`}
                        alt="MFA QR Code"
                        className="w-40 h-40 rounded-xl border border-slate-200 bg-white p-2"
                      />
                      <div className="space-y-2 text-xs text-slate-600">
                        <p className="font-semibold text-slate-900">1. Scan this QR code in your authenticator app.</p>
                        <p>Or enter this secret manually:</p>
                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-slate-800">
                          <span className="truncate max-w-[180px]">{mfaSetupData.secret}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(mfaSetupData.secret);
                              setBannerMsg({ type: 'success', text: 'MFA secret copied.' });
                            }}
                            className="text-blue-600 hover:text-blue-700"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">2. Enter 6-digit verification code</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          maxLength={6}
                          placeholder="123456"
                          value={mfaVerifyCode}
                          onChange={(e) => setMfaVerifyCode(e.target.value.replace(/\D/g, ''))}
                          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono tracking-widest text-slate-900"
                        />
                        <button
                          type="submit"
                          disabled={mfaBusy}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                        >
                          Verify &amp; Enable
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {profile.mfa_enabled && (
                  <form onSubmit={handleDisableMFA} className="space-y-3 border-t border-slate-100 pt-4">
                    <p className="text-xs text-slate-500">To disable two-factor authentication, enter a current 6-digit code from your authenticator app.</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="6-digit TOTP code"
                        value={mfaDisableCode}
                        onChange={(e) => setMfaDisableCode(e.target.value.replace(/\D/g, ''))}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono tracking-widest text-slate-900"
                      />
                      <button
                        type="submit"
                        disabled={mfaBusy}
                        className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
                      >
                        Disable MFA
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Password & Sessions */}
              <div className="space-y-6">
                <form onSubmit={handleChangePassword} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
                    <KeyRound className="w-5 h-5 text-blue-600" />
                    <h2>Change Password</h2>
                  </div>
                  <input
                    type="password"
                    required
                    placeholder="Current password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="New password (min 8 characters)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="px-6 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {savingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </form>

                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Active Sessions</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Revoke all refresh tokens and sign out of every app and device.</p>
                  </div>
                  <button
                    onClick={handleLogoutAll}
                    className="px-4 py-2 rounded-full border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold shrink-0"
                  >
                    Sign Out All Devices
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SUBSCRIPTIONS & ENTITLEMENTS */}
        {activeTab === 'subscriptions' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Your Subscriptions &amp; Entitlements</h2>
                <p className="text-xs text-slate-500">All active plans, study packs, cohort enrollments, and managed workspaces.</p>
              </div>
              <Link
                href="/pricing"
                className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Explore &amp; Upgrade Plans
              </Link>
            </div>

            {subscriptions.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
                <p className="text-sm text-slate-500 mb-4">You don&apos;t have any active subscriptions or entitlements yet.</p>
                <Link href="/pricing" className="inline-flex px-5 py-2.5 rounded-full bg-blue-600 text-white text-xs font-semibold">
                  View Plans
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {subscriptions.map((sub) => (
                  <div key={`${sub.source}-${sub.id}`} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                          {sub.app_module}
                        </span>
                        <span
                          className={`text-xs font-semibold capitalize px-2.5 py-1 rounded-full ${
                            sub.status === 'active' || sub.status === 'trialing'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{sub.plan_name}</h3>
                      {sub.tenant_name && <p className="text-xs text-slate-500 mt-0.5">Workspace: {sub.tenant_name}</p>}
                      <div className="mt-3 text-xs text-slate-500 space-y-1">
                        {sub.price && <p>Rate: <span className="font-semibold text-slate-700">{sub.price}</span></p>}
                        {sub.billing_cycle && <p>Cycle: <span className="capitalize font-semibold text-slate-700">{sub.billing_cycle}</span></p>}
                        {sub.renewal_or_expiry_at && <p>Renewal / Expiry: <span className="font-semibold text-slate-700">{sub.renewal_or_expiry_at}</span></p>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                      <Link
                        href="/pricing"
                        className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                      >
                        Upgrade / Renew
                      </Link>
                      {sub.can_cancel && (
                        <button
                          onClick={() => setCancelTarget(sub)}
                          className="px-4 py-2 rounded-full border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PAYMENTS, RECEIPTS & WALLET */}
        {activeTab === 'payments' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5 text-blue-600" /> Available Wallet</p>
                <p className="text-xl font-bold text-slate-900 mt-1">₦{(wallet.available_balance_ngn || 0).toLocaleString()}</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-semibold text-slate-500">Total Referral Earned</p>
                <p className="text-xl font-bold text-slate-900 mt-1">₦{(wallet.total_earned_ngn || 0).toLocaleString()}</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-semibold text-slate-500">Total Withdrawn</p>
                <p className="text-xl font-bold text-slate-900 mt-1">₦{(wallet.total_withdrawn_ngn || 0).toLocaleString()}</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-semibold text-slate-500">ExamsPRO Coin Balance</p>
                <p className="text-xl font-bold text-slate-900 mt-1">{(wallet.coin_balance || 0).toLocaleString()} coins</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Payment History &amp; Receipts</h2>
                <input
                  type="text"
                  placeholder="Filter by reference, app, or status..."
                  value={paymentSearch}
                  onChange={(e) => setPaymentSearch(e.target.value)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 w-full sm:w-72"
                />
              </div>

              {filteredPayments.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No payment transactions recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500 uppercase">
                      <tr>
                        <th className="py-3 pr-4">Reference</th>
                        <th className="py-3 pr-4">App / Type</th>
                        <th className="py-3 pr-4">Amount</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Fulfillment</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPayments.map((p) => (
                        <tr key={p.id} className="text-slate-700">
                          <td className="py-3 pr-4 font-mono">{p.reference}</td>
                          <td className="py-3 pr-4 capitalize">{p.app_module} · {p.payment_type.replace('_', ' ')}</td>
                          <td className="py-3 pr-4 font-semibold text-slate-900">{formatNaira(p.total_amount_kobo)}</td>
                          <td className="py-3 pr-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-semibold capitalize ${
                                p.status === 'succeeded'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : p.status === 'pending'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 pr-4 capitalize">{p.fulfillment_status}</td>
                          <td className="py-3 text-right space-x-2">
                            {p.status === 'pending' && (
                              <button
                                onClick={() => handleVerifyPendingIntent(p.reference)}
                                disabled={verifyingRef === p.reference}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold"
                              >
                                <RefreshCw className={`w-3 h-3 ${verifyingRef === p.reference ? 'animate-spin' : ''}`} />
                                Verify
                              </button>
                            )}
                            <button
                              onClick={() => setReceiptIntent(p)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                            >
                              Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cancel Subscription Step-Up Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleConfirmCancelSub} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Confirm Cancellation</h3>
              <button type="button" onClick={() => setCancelTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Cancel <strong>{cancelTarget.plan_name}</strong> ({cancelTarget.app_module})?
            </p>
            {profile.mfa_enabled ? (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Enter 6-digit MFA code</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={cancelMfaCode}
                  onChange={(e) => setCancelMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Enter your password</label>
                <input
                  type="password"
                  required
                  value={cancelPassword}
                  onChange={(e) => setCancelPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-700">
                Keep Plan
              </button>
              <button type="submit" disabled={cancelling} className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold">
                {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptIntent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <CheckCircle2 className="w-5 h-5" />
                <h3>Payment Receipt</h3>
              </div>
              <button onClick={() => setReceiptIntent(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 space-y-2 text-xs text-slate-700 border border-slate-200">
              <div className="flex justify-between"><span>Reference</span><span className="font-mono font-semibold">{receiptIntent.reference}</span></div>
              <div className="flex justify-between"><span>Module</span><span className="uppercase font-semibold">{receiptIntent.app_module}</span></div>
              <div className="flex justify-between"><span>Resource</span><span className="font-semibold">{receiptIntent.resource_id}</span></div>
              <div className="flex justify-between"><span>Base Amount</span><span>{formatNaira(receiptIntent.base_amount_kobo)}</span></div>
              {receiptIntent.discount_kobo > 0 && (
                <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatNaira(receiptIntent.discount_kobo)}</span></div>
              )}
              <div className="flex justify-between"><span>VAT</span><span>{formatNaira(receiptIntent.vat_kobo)}</span></div>
              <div className="flex justify-between"><span>Gateway Fee</span><span>{formatNaira(receiptIntent.gateway_fee_kobo)}</span></div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                <span>Total Paid</span>
                <span>{formatNaira(receiptIntent.total_amount_kobo)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CentralAccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center pt-24">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <AccountPortalContent />
    </Suspense>
  );
}
