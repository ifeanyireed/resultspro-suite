'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IconMail as Mail, IconLock as Lock, IconShieldCheck as ShieldCheck, IconArrowRight as ArrowRight, IconLoader2 as Loader2, IconSparkles as Sparkles, IconBuilding as Building2, IconUsers as Users, IconEye as Eye, IconEyeOff as EyeOff } from '@tabler/icons-react';

import { useAuthStore } from '@/store/useAuthStore';
import toast from 'react-hot-toast';
import api from '@/lib/api';

export interface SharedLoginPageProps {
  appName?: string;
  appDescription?: string;
  brandTitle?: string;
  brandSubtitle?: string;
  logoSrc?: string;
  redirectPath?: string;
  loginEndpoint?: string;
}

export default function SharedLoginPage({
  appName = "Edu Suite",
  appDescription = "The Engine Powering Modern Education.",
  brandTitle = "ResultsPRO",
  brandSubtitle = "RESULTSPRO EDU SUITE",
  logoSrc = "/logo.png",
  redirectPath = "/dashboard",
  loginEndpoint = "/auth/login",
  children,
}: SharedLoginPageProps & { children?: React.ReactNode }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const setAuth = useAuthStore((state) => state.setAuth);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await api.post(loginEndpoint, { email, password, app_id: 'tutorspro' });
      const token = res.data.token || res.data.access_token;
      if (token) {
        let targetPath = redirectPath;
        try {
          // Decode JWT to get roles since it's not always in res.data.user
          const payload = JSON.parse(atob(token.split('.')[1]));
          const roles = payload.roles || res.data.user?.roles || [];
          
          if (!res.data.user.role && roles.length > 0) {
             const primaryRole = roles.find((r: string) => ["TUTOR", "tutor", "TEACHER", "teacher", "STUDENT", "student", "PARENT", "parent"].includes(r));
             res.data.user.role = primaryRole || roles[0];
          }
          
          if (roles.includes("TUTOR") || roles.includes("tutor") || roles.includes("TEACHER") || roles.includes("teacher")) targetPath = "/tutor/dashboard";
          else if (roles.includes("STUDENT") || roles.includes("student")) targetPath = "/student/dashboard";
          else if (roles.includes("PARENT") || roles.includes("parent")) targetPath = "/parent/dashboard";
        } catch (e) {
          console.error("Failed to parse token for redirect", e);
        }
        
        setAuth(res.data.user, token, res.data.refresh_token);
        toast.success("Login successful!");
        
        router.push(targetPath);
      } else {
        toast.error("No token received from server");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex">
      {/* Left Panel - Branding & Aesthetic */}
      <div className="hidden lg:flex w-[55%] relative overflow-hidden bg-[#0D1060]">
        {/* 3D Pixar Background Image & Cinematic Overlay */}
        <div aria-hidden className="absolute inset-0 z-0">
          <img
            src="/photo09.jpeg"
            alt="TutorsPRO Digital Campus"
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
          {/* Brand Logo */}
          <div className="flex items-center space-x-3">
            <Image src={logoSrc} alt={brandTitle} width={64} height={64} className="object-contain" priority />
            <div>
              <h1 className="font-bold text-white text-3xl tracking-tight">{brandTitle}</h1>
              <p className="text-blue-400 font-semibold text-xs uppercase tracking-widest">{brandSubtitle}</p>
            </div>
          </div>

          {/* Value Proposition */}
          <div className="max-w-xl">
            <div className="inline-flex items-center space-x-2 bg-blue-500/10 border border-blue-500/20 text-blue-300 px-4 py-1.5 rounded-full text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />
              <span>Version 2.0 Released</span>
            </div>
            <h2 className="text-5xl font-bold text-white leading-[1.1] tracking-tight mb-6">
              {appDescription}
            </h2>
            <p className="text-slate-400 text-lg leading-relaxed mb-10">
              Manage schools, tutors, assessments, and payments across the entire ecosystem from one centralized command center.
            </p>

            <div className="flex space-x-8">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Building2 className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <h4 className="text-white font-semibold text-xl">140+</h4>
                  <p className="text-slate-400 text-sm">Active Schools</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-purple-400" />
                </div>
                <div>
                  <h4 className="text-white font-semibold text-xl">4.8k+</h4>
                  <p className="text-slate-400 text-sm">Total Users</p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Note */}
          <div className="flex items-center space-x-2 text-slate-500 text-sm font-medium">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <span>End-to-end encrypted infrastructure</span>
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-[45%] bg-white flex items-center justify-center p-8 sm:p-16 relative">
        {/* Mobile Logo overlay */}
        <div className="lg:hidden flex items-center justify-center mb-10 w-full absolute top-8 left-0 right-0">
           <Image src={logoSrc || "/logo.png"} alt="Logo" width={64} height={64} className="object-contain" />
        </div>

        <div className="w-full max-w-md">
          <div className="mb-10 text-center lg:text-left">
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight mb-2">Welcome Back</h2>
            <p className="text-slate-500 font-medium">Enter your credentials to access the admin hub.</p>
          </div>

          {children || (
          <form onSubmit={handleLogin} className="space-y-6">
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

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-slate-700">Password</label>
                <Link href="/forgot-password" className="text-sm font-semibold text-blue-600 hover:text-blue-700">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-11 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-full text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center items-center py-3.5 px-4 border border-transparent rounded-full shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 transition-all disabled:opacity-70 disabled:cursor-not-allowed group"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Sign in to Dashboard
                  <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>
          )}

          <div className="mt-8 text-center">
            <p className="text-xs text-slate-400 font-medium">
              Protected by reCAPTCHA and subject to the ResultsPRO{' '}
              <a href="https://www.resultspro.ng/privacy" className="text-slate-600 hover:underline">Privacy Policy</a> and{' '}
              <a href="https://www.resultspro.ng/terms" className="text-slate-600 hover:underline">Terms of Service</a>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
