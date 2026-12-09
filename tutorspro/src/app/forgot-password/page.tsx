"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import axios from 'axios';
import {
  IconMail as Mail,
  IconArrowRight as ArrowRight,
  IconArrowLeft as ArrowLeft,
  IconLoader2 as Loader2,
  IconSparkles as Sparkles,
  IconShieldCheck as ShieldCheck,
  IconCircleCheck as CheckCircle2,
  IconKey as KeyRound,
} from '@tabler/icons-react';
import { MotionRise } from '@/components/ScrollRiseProvider';
import { USERS_API } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');
    try {
      await axios.post(
        `${USERS_API}/api/v1/auth/forgot-password`,
        {
          email: email.trim(),
          app_id: 'tutorspro',
          redirect_url: `${window.location.origin}/reset-password`,
        },
        { withCredentials: true }
      );
      setSubmitted(true);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status && status >= 500) {
        setErrorMsg(err?.response?.data?.error || err?.response?.data?.message || 'Unable to send recovery email right now. Please try again.');
      } else {
        setSubmitted(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex">
      {/* Left Panel - Branding & Aesthetic */}
      <div className="hidden lg:flex w-[55%] relative overflow-hidden bg-[#0D1060]">
        <div aria-hidden className="absolute inset-0 z-0">
          <img
            src="/photo07.jpeg"
            alt="TutorsPRO"
            className="w-full h-full object-cover object-center opacity-35"
          />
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
              <span className="text-xs font-semibold text-blue-100 uppercase tracking-wider">Account Recovery</span>
            </div>
            <h2 className="text-5xl font-extrabold text-white tracking-tight leading-tight mb-6">
              Restore Secure<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
                Portal Access.
              </span>
            </h2>
            <p className="text-slate-300 text-lg leading-relaxed">
              Enter your registered email address and we will dispatch a secure password reset link.
            </p>
          </MotionRise>

          <div className="flex items-center space-x-2 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Protected by ResultsPRO Central Identity</span>
          </div>
        </div>
      </div>

      {/* Right Panel - Recovery Form */}
      <div className="w-full lg:w-[45%] flex items-center justify-center bg-white p-8 sm:p-16">
        <MotionRise className="w-full max-w-md">
          <div className="lg:hidden flex items-center space-x-3 mb-10">
            <Image src="/logo.png" alt="TutorsPRO" width={40} height={40} className="object-contain" />
            <span className="font-bold text-slate-900 text-2xl tracking-tight">TutorsPRO</span>
          </div>

          <div className="mb-8">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-2">Forgot Password?</h2>
            <p className="text-slate-500 font-medium">
              Enter your account email address to receive a password recovery link.
            </p>
          </div>

          {submitted ? (
            <div className="p-6 rounded-2xl border border-emerald-200 bg-emerald-50 space-y-4">
              <div className="flex items-center space-x-2 text-emerald-800 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Recovery Email Dispatched</span>
              </div>
              <p className="text-sm text-emerald-900/80 leading-relaxed">
                If an account exists for <strong>{email}</strong>, a password reset link has been sent to your inbox.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setEmail('');
                }}
                className="text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                Try another email address
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="p-3 text-sm rounded-lg border border-red-200 bg-red-50 text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-slate-700">Email Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-full text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center items-center py-3.5 px-4 border border-transparent rounded-full shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 transition-all disabled:opacity-70 disabled:cursor-not-allowed group cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <KeyRound className="mr-2 w-4 h-4" />
                    Send Recovery Link
                    <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="mt-8 flex items-center justify-between text-sm">
            <Link href="/login" className="inline-flex items-center font-semibold text-blue-600 hover:text-blue-700">
              <ArrowLeft className="mr-1.5 w-4 h-4" />
              Back to Sign In
            </Link>
            <Link href="/contact" className="font-medium text-slate-500 hover:text-slate-700">
              Need help? Contact Support
            </Link>
          </div>
        </MotionRise>
      </div>
    </div>
  );
}
