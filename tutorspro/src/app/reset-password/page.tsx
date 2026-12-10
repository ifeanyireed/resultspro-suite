"use client";

import React, { useState, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import axios from 'axios';
import {
  IconLock as Lock,
  IconEye as Eye,
  IconEyeOff as EyeOff,
  IconArrowRight as ArrowRight,
  IconArrowLeft as ArrowLeft,
  IconLoader2 as Loader2,
  IconSparkles as Sparkles,
  IconCircleCheck as CheckCircle2,
} from '@tabler/icons-react';
import { MotionRise } from '@/components/ScrollRiseProvider';
import { USERS_API } from '@/lib/api';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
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

    setIsLoading(true);
    try {
      await axios.post(
        `${USERS_API}/api/v1/auth/reset-password`,
        { token, new_password: newPassword },
        { withCredentials: true }
      );
      setSuccess(true);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message;
      setErrorMsg(msg || 'Invalid or expired reset link. Please request a new one.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex">
      {/* Left Panel */}
      <div className="hidden lg:flex w-[55%] relative overflow-hidden bg-[#0D1060]">
        <div aria-hidden className="absolute inset-0 z-0">
          <Image src="/photo07.jpeg" alt="" fill className="object-cover opacity-25" priority />
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(155deg, rgba(13,16,96,0.94) 0%, rgba(13,16,96,0.75) 55%, rgba(21,101,192,0.55) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 w-full h-full flex flex-col justify-between p-16">
          <div className="flex items-center space-x-3">
            <Image src="/logo.png" alt="TutorsPRO" width={64} height={64} className="object-contain" priority />
            <div>
              <h1 className="font-bold text-white text-3xl tracking-tight">TutorsPRO</h1>
              <p className="text-blue-400 font-semibold text-xs uppercase tracking-widest">RESULTSPRO EDU SUITE</p>
            </div>
          </div>

          <MotionRise className="max-w-xl">
            <div className="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/15 mb-6">
              <Sparkles className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-semibold text-blue-100 uppercase tracking-wider">Password Reset</span>
            </div>
            <h2 className="text-5xl font-extrabold text-white tracking-tight leading-tight mb-6">
              Set a New<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
                Secure Password
              </span>
            </h2>
            <p className="text-slate-300 text-lg leading-relaxed">
              Choose a strong password to protect your TutorsPRO account and regain immediate access.
            </p>
          </MotionRise>

          <div className="text-xs text-slate-400">
            &copy; {new Date().getFullYear()} ResultsPRO.ng &bull; Centralized Identity
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="w-full lg:w-[45%] flex items-center justify-center p-8 sm:p-12 bg-white">
        <div className="w-full max-w-md">
          <Link href="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900 mb-8">
            <ArrowLeft className="w-4 h-4" /> Back to Sign In
          </Link>

          {success ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mb-4" />
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Password Reset Complete</h2>
              <p className="text-sm text-slate-600 mb-6">
                Your password has been updated. You can now sign in with your new password.
              </p>
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="w-full py-3.5 px-6 rounded-xl bg-[#0D1060] text-white font-semibold hover:bg-[#1a1fa8] transition flex items-center justify-center gap-2 cursor-pointer"
              >
                Continue to Sign In <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-3xl font-bold text-slate-900 mb-2">Reset Password</h2>
              <p className="text-slate-500 mb-8">Enter and confirm your new password below.</p>

              {errorMsg && (
                <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">New Password</label>
                  <div className="relative">
                    <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full pl-11 pr-11 py-3 rounded-xl border border-slate-200 text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Confirm Password</label>
                  <div className="relative">
                    <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 px-6 rounded-xl bg-[#0D1060] text-white font-semibold hover:bg-[#1a1fa8] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Reset Password <ArrowRight className="w-4 h-4" /></>}
                </button>
              </form>
            </>
          )}
        </div>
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
