'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTenant } from '@/components/TenantProvider';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import { useAuthStore } from '@/store/useAuthStore';
import api from '@/lib/api';
import {
  IconSchool,
  IconUsers,
  IconUserCheck,
  IconShieldLock,
  IconArrowRight,
  IconCheck,
  IconLock,
  IconMail,
  IconEye,
  IconEyeOff
} from '@tabler/icons-react';

type PortalRole = 'student' | 'parent' | 'teacher' | 'admin';

const ROLE_CONFIG: Record<
  PortalRole,
  {
    label: string;
    badge: string;
    dashboardPath: string;
    idLabel: string;
    idPlaceholder: string;
    demoEmail: string;
    demoName: string;
    icon: any;
    perks: string[];
  }
> = {
  student: {
    label: 'Student',
    badge: 'Learner Workspace',
    dashboardPath: '/student/dashboard',
    idLabel: 'Student Admission Number or Email',
    idPlaceholder: 'e.g. GHA/2026/0142 or student@greenwood.scholars.ng',
    demoEmail: 'student@greenwood.scholars.ng',
    demoName: 'Chidinma Adeleke (SSS 2)',
    icon: IconSchool,
    perks: ['Access ClassroomPRO lesson handouts & SRS flashcards', 'Take practice CBT mock tests & coding quests', 'View official terminal report cards & class rankings']
  },
  parent: {
    label: 'Parent / Guardian',
    badge: 'Family Portal',
    dashboardPath: '/parent/dashboard',
    idLabel: 'Registered Parent Email or Phone',
    idPlaceholder: 'parent@greenwood.scholars.ng or +234 803 000 0000',
    demoEmail: 'parent@greenwood.scholars.ng',
    demoName: 'Chief & Mrs. O. Adeleke',
    icon: IconUsers,
    perks: ['Monitor real-time continuous assessment & broadsheets', 'Pay school fees & download verified receipts', 'Book 1-on-1 remedial tutors & message class teachers']
  },
  teacher: {
    label: 'Teacher',
    badge: 'Faculty Workspace',
    dashboardPath: '/teacher/dashboard',
    idLabel: 'Staff Email or Teacher ID',
    idPlaceholder: 'teacher@greenwood.scholars.ng',
    demoEmail: 'teacher@greenwood.scholars.ng',
    demoName: 'Mr. Tunde Ogunleye (STEM)',
    icon: IconUserCheck,
    perks: ['Automated CA1/CA2 mark entry & class broadsheets', 'Publish NERDC lesson handouts & formative quizzes', 'Track student attendance, homework & tutoring schedule']
  },
  admin: {
    label: 'Admin / Principal',
    badge: 'Institutional Command',
    dashboardPath: '/admin/pulse',
    idLabel: 'Administrator Email',
    idPlaceholder: 'admin@greenwood.scholars.ng',
    demoEmail: 'admin@greenwood.scholars.ng',
    demoName: 'Dr. (Mrs.) Folake Adeyemi',
    icon: IconShieldLock,
    perks: ['360° School Pulse, enrollment & revenue telemetry', 'Admissions CRM pipeline, inquiries & campus tours', 'Master timetable, bursary, hostel & transport oversight']
  }
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { tenant } = useTenant();
  const setAuth = useAuthStore((s) => s.setAuth);

  const schoolName = tenant?.name || 'Greenwood High Academy';
  const schoolLogo = tenant?.logo_url || '/logo.png';

  const initialRole = (searchParams.get('role') as PortalRole) || 'student';
  const [role, setRole] = useState<PortalRole>(
    ['student', 'parent', 'teacher', 'admin'].includes(initialRole) ? initialRole : 'student'
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showQuickDemo, setShowQuickDemo] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
      const host = window.location.hostname.toLowerCase();
      setShowQuickDemo(
        host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost')
      );
    }
  }, []);

  useEffect(() => {
    const r = searchParams.get('role') as PortalRole;
    if (r && ['student', 'parent', 'teacher', 'admin'].includes(r)) {
      setRole(r);
    }
  }, [searchParams]);

  const activeConfig = ROLE_CONFIG[role];

  const completeSessionAndRedirect = (userObj: any, tokenStr: string, refreshTokenStr?: string | null) => {
    setAuth(userObj, tokenStr, refreshTokenStr || '');
    document.cookie = `user_role=${role}; path=/; max-age=86400; SameSite=Lax`;
    document.cookie = `token=${tokenStr}; path=/; max-age=86400; SameSite=Lax`;
    const redirectOverride = searchParams.get('redirect');
    router.push(redirectOverride || activeConfig.dashboardPath);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.post('/v1/auth/login', {
        email: identifier,
        password,
        app_id: 'scholars_ng',
        ...(tenant?.id ? { tenant_id: tenant.id } : {}),
        ...(tenant?.slug ? { tenant_slug: tenant.slug } : {}),
      });
      const token = res.data?.token || res.data?.access_token;
      if (token) {
        completeSessionAndRedirect(
          res.data.user || { id: '1', name: activeConfig.demoName, email: identifier, role },
          token,
          res.data?.refresh_token
        );
        return;
      }
      setErrorMsg('No access token returned from authentication service.');
    } catch (err: any) {
      if (process.env.NEXT_PUBLIC_ALLOW_DEMO_AUTH === 'true') {
        completeSessionAndRedirect(
          { id: `demo-${role}`, name: activeConfig.demoName, email: identifier || activeConfig.demoEmail, role },
          `demo-jwt-${role}`
        );
        return;
      }
      setErrorMsg(err?.response?.data?.error || err?.response?.data?.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = (targetRole: PortalRole) => {
    const cfg = ROLE_CONFIG[targetRole];
    setRole(targetRole);
    setIdentifier(cfg.demoEmail);
    setPassword('Password123!');
    setErrorMsg('');
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light">
      {/* ── Left Column: School Branding & Role Highlights ── */}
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
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none', marginBottom: '3rem' }}>
            <img src={schoolLogo} alt={schoolName} style={{ height: '48px', width: 'auto', objectFit: 'contain' }} />
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#fff', letterSpacing: '-0.02em' }}>{schoolName}</div>
              <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--color-nets-red)', letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                Digital Campus Portal
              </div>
            </div>
          </Link>

          <div className="overline-dark" style={{ marginBottom: '1rem' }}>
            {activeConfig.badge}
          </div>
          <h1 className="text-d4 fw-300 text-white mb-4">
            Welcome to the <strong className="fw-700">{activeConfig.label}</strong> Portal.
          </h1>
          <p className="text-sm text-muted-light leading-relaxed mb-8">
            Sign in with your school credentials to access your personalized {schoolName} dashboard.
          </p>

          <MotionStagger className="space-y-3 mb-10">
            {activeConfig.perks.map((perk, idx) => (
              <MotionRise key={idx} className="flex items-start gap-3 text-xs text-white/90">
                <IconCheck size={16} color="#4ade80" className="shrink-0 mt-0.5" />
                <span className="leading-relaxed">{perk}</span>
              </MotionRise>
            ))}
          </MotionStagger>
        </MotionRise>

        <MotionRise delay={0.15} style={{ position: 'relative', zIndex: 1 }} className="pt-6 border-t border-white/10 flex items-center justify-between text-xs text-white/60">
          <Link href="/" style={{ color: '#fff', textDecoration: 'none', fontWeight: 600 }}>
            &larr; Back to School Website
          </Link>
          <span>Powered by ScholarsNG</span>
        </MotionRise>
      </div>

      {/* ── Right Column: Role Selector & Auth Form ── */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-white">
        <MotionRise style={{ width: '100%', maxWidth: '500px' }}>
          <MotionRise className="mb-8">
            <div className="overline" style={{ marginBottom: '0.5rem' }}>Campus Authentication</div>
            <h2 className="text-d4 fw-600 mb-2">Sign in to Your Dashboard</h2>
            <p className="text-sm text-muted">
              Choose your portal role below and enter your credentials.
            </p>
          </MotionRise>

          {/* 4 Role Tabs */}
          <MotionStagger className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-8">
            {(['student', 'parent', 'teacher', 'admin'] as PortalRole[]).map((r) => {
              const cfg = ROLE_CONFIG[r];
              const Icon = cfg.icon;
              const isSelected = role === r;
              return (
                <MotionRise key={r}>
                  <button
                    type="button"
                    onClick={() => setRole(r)}
                    style={{
                      width: '100%',
                      padding: '0.75rem 0.5rem',
                      borderRadius: '2px',
                      border: isSelected ? '2px solid var(--color-nets-navy)' : '1px solid var(--color-nets-border)',
                      background: isSelected ? 'rgba(26, 31, 168, 0.06)' : '#fff',
                      color: isSelected ? 'var(--color-nets-navy)' : 'var(--color-nets-text-2)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.35rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Icon size={20} />
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {r}
                    </span>
                  </button>
                </MotionRise>
              );
            })}
          </MotionStagger>

          <form onSubmit={handleLogin} className="space-y-5">
            {errorMsg && (
              <div className="p-3 text-sm rounded border border-red-200 bg-red-50 text-red-700">
                {errorMsg}
              </div>
            )}
            <div>
              <label className="field-label">{activeConfig.idLabel}</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={activeConfig.idPlaceholder}
                  className="input"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="field-label" style={{ marginBottom: 0 }}>Password / Portal PIN</label>
                <Link href="/forgot-password" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-nets-navy)', textDecoration: 'none' }}>
                  Forgot Password / PIN?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: 'var(--color-nets-text-2)',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-navy w-full"
              style={{ width: '100%' }}
            >
              {loading ? 'Signing in...' : `Sign In to ${activeConfig.label} Dashboard`} <IconArrowRight size={18} />
            </button>
          </form>

          {/* Instant Demo Role Switcher for Local Dev Testing */}
          {showQuickDemo && (
            <div className="mt-8 pt-6 border-t border-gray-200">
              <div className="text-xs fw-700 uppercase tracking-wider text-muted mb-3">
                Quick Demo Dashboard Access (Dev Localhost)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['student', 'parent', 'teacher', 'admin'] as PortalRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleQuickDemo(r)}
                    className="btn btn-sm"
                    style={{
                      background: 'var(--color-nets-light)',
                      color: 'var(--color-nets-navy)',
                      border: '1px solid var(--color-nets-border)',
                      fontSize: '0.75rem',
                      padding: '0.5rem'
                    }}
                  >
                    {r.charAt(0).toUpperCase() + r.slice(1)} &rarr;
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
            <span>New parent or student?</span>
            <Link href="/register" className="fw-700 text-navy" style={{ color: 'var(--color-nets-navy)', textDecoration: 'none' }}>
              Activate Your Portal Account &rarr;
            </Link>
          </div>
        </MotionRise>
      </div>
    </div>
  );
}

export default function PortalLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading Portal...</div>}>
      <LoginContent />
    </Suspense>
  );
}
