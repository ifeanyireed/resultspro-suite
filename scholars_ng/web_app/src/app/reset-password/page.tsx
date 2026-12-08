"use client";

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconLock,
  IconShieldLock,
} from '@tabler/icons-react';
import { MotionRise } from '@/components/ScrollRiseProvider';
import { useTenant } from '@/components/TenantProvider';
import api from '@/lib/api';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { tenant } = useTenant();
  const token = searchParams.get('token') || '';

  const schoolName = tenant?.name || 'Greenwood High Academy';
  const schoolLogo = tenant?.logo_url || '/logo.png';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!token) {
      setErrorMsg('Invalid or missing reset token. Please request a new password reset link.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/v1/auth/reset-password', {
        token,
        new_password: newPassword,
      });
      setSuccess(true);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message;
      setErrorMsg(msg || 'Invalid or expired reset link. Please request a new one.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light">
      {/* Left Column: School Branding */}
      <div
        className="lg:col-span-5 relative flex flex-col justify-between p-8 sm:p-12 lg:p-16 text-white overflow-hidden"
        style={{ background: 'var(--color-nets-navy-dark)' }}
      >
        <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 0, opacity: 0.22 }}>
          <img src="/photo07.jpeg" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            background: 'linear-gradient(160deg, rgba(13,16,96,0.96) 0%, rgba(26,31,168,0.85) 100%)'
          }}
        />

        <MotionRise style={{ position: 'relative', zIndex: 1 }}>
          <Link href="/" className="inline-flex items-center gap-3 mb-10 text-white no-underline">
            <img src={schoolLogo} alt={schoolName} className="h-12 w-auto object-contain" />
            <div>
              <div className="text-lg font-bold tracking-tight">{schoolName}</div>
              <div className="text-xs uppercase tracking-widest text-white/60">Scholars.ng Portal</div>
            </div>
          </Link>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold uppercase tracking-wider mb-6">
            <IconShieldLock size={14} /> Secure Password Reset
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold leading-tight mb-4">
            Create a new portal password
          </h1>
          <p className="text-white/75 text-sm sm:text-base leading-relaxed max-w-md">
            Choose a strong password to protect your {schoolName} account and restore access to your workspace.
          </p>
        </MotionRise>

        <div className="relative z-10 text-xs text-white/50 mt-10">
          Powered by Scholars.ng &bull; ResultsPRO Edu Suite
        </div>
      </div>

      {/* Right Column: Reset Password Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <MotionRise className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-8 sm:p-10">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-navy mb-6 no-underline"
          >
            <IconArrowLeft size={14} /> Back to Sign In
          </Link>

          {success ? (
            <div className="py-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5">
                <IconCheck size={24} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Password updated</h2>
              <p className="text-sm text-gray-600 mb-6">
                Your password has been reset successfully. You can now sign in with your new password.
              </p>
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="btn btn-red w-full justify-center py-3 text-sm font-bold flex items-center gap-2 cursor-pointer"
              >
                Continue to Sign In <IconArrowRight size={16} />
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Reset your password</h2>
              <p className="text-sm text-gray-600 mb-6">
                Enter and confirm your new password below.
              </p>

              {errorMsg && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="input pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className="input pr-11"
                    />
                    <IconLock size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-red w-full justify-center py-3.5 text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Updating Password...' : 'Reset Password'} <IconArrowRight size={18} />
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between">
                <span>Link expired?</span>
                <Link href="/forgot-password" className="font-bold text-navy no-underline hover:underline">
                  Request a new reset link &rarr;
                </Link>
              </div>
            </>
          )}
        </MotionRise>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
