'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircleIcon,
  DevicePhoneMobileIcon,
  ExclamationTriangleIcon,
  KeyIcon,
  ClipboardDocumentCheckIcon,
} from '@heroicons/react/24/outline';

interface InvitePreview {
  invite_code: string;
  full_name: string;
  role: string;
  linked_ward_or_class: string;
  school_name: string;
  tenant_id: string;
  tenant_slug: string;
  account_status: string;
  requires_password_setup: boolean;
}

function getUsersApiBase(): string {
  const usersApi = process.env.NEXT_PUBLIC_USERS_API;
  if (usersApi) return usersApi.replace(/\/$/, '');
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
  if (apiUrl) return apiUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
  return 'https://resultspro-service-users.vercel.app';
}

function InviteRedemptionContent() {
  const searchParams = useSearchParams();
  const initialCode = (searchParams.get('code') || '').trim().toUpperCase();

  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(Boolean(initialCode));
  const [submitting, setSubmitting] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);
  const [activatedEmail, setActivatedEmail] = useState('');
  const [copied, setCopied] = useState(false);

  const loadPreview = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const res = await fetch(
        `${getUsersApiBase()}/api/v1/public/mobile-invites/preview?code=${encodeURIComponent(clean)}`,
        { headers: { Accept: 'application/json' } }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || data?.message || 'Invite code could not be verified.');
      } else {
        setPreview(data);
      }
    } catch {
      setError('Network error verifying invite code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      loadPreview(initialCode);
    }
  }, [initialCode]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) return;
    setError(null);

    if (preview.requires_password_setup) {
      if (password.trim().length < 6) {
        setError('Please choose a password of at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password.trim()) {
      setError('Enter your account password to sign in.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${getUsersApiBase()}/api/v1/public/mobile-invites/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          invite_code: preview.invite_code,
          new_password: preview.requires_password_setup ? password.trim() : undefined,
          password: !preview.requires_password_setup ? password.trim() : undefined,
          device_platform: 'Web Invite Portal',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || data?.message || 'Activation failed.');
        return;
      }
      setActivatedEmail(data?.user?.email || '');
      setActivated(true);
    } catch {
      setError('Network error activating account.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && preview) {
      navigator.clipboard.writeText(preview.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a2e70] via-[#146ef5] to-[#0f172a] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-7 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#146ef5] flex items-center justify-center">
            <DevicePhoneMobileIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-gray-900">ResultsPro Mobile Invite</h1>
            <p className="text-xs text-gray-500">Activate your school workspace access</p>
          </div>
        </div>

        {!preview && !loading && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadPreview(code);
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
              Enter Invite Code
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. MOB-PRN-A1B2C3"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-mono text-gray-900 focus:outline-none focus:border-[#146ef5]"
            />
            <button
              type="submit"
              className="w-full bg-[#146ef5] hover:bg-[#105bd1] text-white font-bold text-sm py-3 rounded-full transition-all cursor-pointer"
            >
              Verify Invite Code
            </button>
          </form>
        )}

        {loading && (
          <div className="py-8 text-center text-sm text-gray-500">Verifying invite code...</div>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
            <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {preview && !activated && (
          <form onSubmit={handleActivate} className="space-y-4">
            <div className="rounded-2xl bg-blue-50/70 border border-blue-200 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#146ef5]">
                  {preview.role.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={copyCode}
                  className="inline-flex items-center gap-1 font-mono text-xs font-bold bg-white px-2.5 py-1 rounded-lg border border-blue-200 text-gray-800 cursor-pointer"
                >
                  {preview.invite_code}
                  <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-[#146ef5]" />
                  {copied && <span className="text-[10px] text-emerald-600">Copied</span>}
                </button>
              </div>
              <div className="text-base font-bold text-gray-900">{preview.full_name}</div>
              <div className="text-xs text-gray-600">
                School: <strong>{preview.school_name || preview.tenant_slug}</strong>
              </div>
              {preview.linked_ward_or_class && (
                <div className="text-xs text-gray-600">Scope: {preview.linked_ward_or_class}</div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                {preview.requires_password_setup ? 'Create Password' : 'Enter Your Password'}
              </label>
              <div className="relative">
                <KeyIcon className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#146ef5]"
                />
              </div>
            </div>

            {preview.requires_password_setup && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#146ef5]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#146ef5] hover:bg-[#105bd1] disabled:opacity-60 text-white font-bold text-sm py-3 rounded-full transition-all cursor-pointer"
            >
              {submitting
                ? 'Activating...'
                : preview.requires_password_setup
                ? 'Activate Account'
                : 'Verify & Continue'}
            </button>
          </form>
        )}

        {activated && (
          <div className="space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircleIcon className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-extrabold text-gray-900">Account Activated!</h2>
            <p className="text-xs text-gray-600 leading-relaxed">
              Open the <strong>ResultsPro</strong> mobile app on iOS or Android and sign in
              {activatedEmail ? (
                <>
                  {' '}
                  with <strong className="font-mono">{activatedEmail}</strong>
                </>
              ) : null}{' '}
              or continue to the web portal below.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center w-full bg-[#146ef5] hover:bg-[#105bd1] text-white font-bold text-sm py-3 rounded-full transition-all"
            >
              Continue to Web Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0a2e70] flex items-center justify-center text-white text-sm">
          Loading invite...
        </div>
      }
    >
      <InviteRedemptionContent />
    </Suspense>
  );
}
