'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTenant } from '@/components/TenantProvider';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import api from '@/lib/api';
import {
  IconSchool,
  IconUsers,
  IconUserCheck,
  IconShieldLock,
  IconArrowRight,
  IconCheck,
  IconKey
} from '@tabler/icons-react';

type PortalRole = 'student' | 'parent' | 'teacher' | 'admin';

const ROLE_CONFIG: Record<
  PortalRole,
  {
    label: string;
    badge: string;
    idLabel: string;
    idPlaceholder: string;
    icon: any;
    steps: string[];
  }
> = {
  student: {
    label: 'Student',
    badge: 'Learner Account Recovery',
    idLabel: 'Student Admission Number or Email',
    idPlaceholder: 'e.g. GHA/2026/0142 or student@scholars.ng',
    icon: IconSchool,
    steps: [
      'Enter your registered student email or admission number',
      'Receive a secure one-time recovery link or reset code',
      'Set a new portal password and return to your classes'
    ]
  },
  parent: {
    label: 'Parent / Guardian',
    badge: 'Family Account Recovery',
    idLabel: 'Registered Parent Email or Phone',
    idPlaceholder: 'parent@scholars.ng or +234 803 000 0000',
    icon: IconUsers,
    steps: [
      'Enter the email address or phone linked to your family account',
      'Receive a verified recovery code via email or SMS',
      'Restore access to report cards, fees, and teacher updates'
    ]
  },
  teacher: {
    label: 'Teacher',
    badge: 'Faculty Account Recovery',
    idLabel: 'Staff Email or Teacher ID',
    idPlaceholder: 'teacher@scholars.ng',
    icon: IconUserCheck,
    steps: [
      'Enter your official school staff email address',
      'Follow the verification link sent to your faculty inbox',
      'Regain access to gradebooks, attendance, and lesson plans'
    ]
  },
  admin: {
    label: 'Admin / Principal',
    badge: 'Institutional Account Recovery',
    idLabel: 'Administrator Email',
    idPlaceholder: 'admin@scholars.ng',
    icon: IconShieldLock,
    steps: [
      'Enter your institutional administrator email address',
      'Complete identity verification via your recovery inbox',
      'Resume campus operations, admissions, and bursary oversight'
    ]
  }
};

function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const { tenant } = useTenant();

  const schoolName = tenant?.name || 'Digital Campus';
  const schoolLogo = tenant?.logo_url || '/logo.png';

  const initialRole = (searchParams.get('role') as PortalRole) || 'student';
  const [role, setRole] = useState<PortalRole>(
    ['student', 'parent', 'teacher', 'admin'].includes(initialRole) ? initialRole : 'student'
  );
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const activeConfig = ROLE_CONFIG[role];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      await api.post('/v1/auth/forgot-password', {
        email: identifier.trim(),
        app_id: 'scholars_ng',
        redirect_url: `${window.location.origin}/reset-password`,
        ...(tenant?.id ? { tenant_id: tenant.id } : {}),
        ...(tenant?.slug ? { tenant_slug: tenant.slug } : {}),
      });
      setSubmitted(true);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message;
      if (err?.response?.status && err.response.status >= 500) {
        setErrorMsg(msg || 'Unable to process recovery request right now. Please try again.');
      } else {
        // Avoid account enumeration on 404/400 while surfacing explicit validation errors if returned
        setSubmitted(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light">
      {/* ── Left Column: School Branding & Recovery Guidance ── */}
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
            Recover Your <strong className="fw-700">{activeConfig.label}</strong> Access.
          </h1>
          <p className="text-sm text-muted-light leading-relaxed mb-8">
            Reset your {schoolName} portal password or PIN securely in a few steps.
          </p>

          <MotionStagger className="space-y-3 mb-10">
            {activeConfig.steps.map((step, idx) => (
              <MotionRise key={idx} className="flex items-start gap-3 text-xs text-white/90">
                <IconCheck size={16} color="#4ade80" className="shrink-0 mt-0.5" />
                <span className="leading-relaxed">{step}</span>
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

      {/* ── Right Column: Role Selector & Recovery Form ── */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-white">
        <MotionRise style={{ width: '100%', maxWidth: '500px' }}>
          <MotionRise className="mb-8">
            <div className="overline" style={{ marginBottom: '0.5rem' }}>Password &amp; PIN Recovery</div>
            <h2 className="text-d4 fw-600 mb-2">Reset Portal Password / PIN</h2>
            <p className="text-sm text-muted">
              Select your portal role and enter your registered email, phone, or admission ID.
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
                    onClick={() => {
                      setRole(r);
                      setSubmitted(false);
                      setErrorMsg('');
                    }}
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

          {submitted ? (
            <div className="p-6 rounded border border-green-200 bg-green-50/70 mb-6">
              <div className="flex items-center gap-2 fw-700 text-navy mb-2">
                <IconCheck size={20} className="text-green-600 shrink-0" />
                <span>Recovery Instructions Sent</span>
              </div>
              <p className="text-sm text-muted leading-relaxed mb-4">
                If an account matches <strong>{identifier}</strong>, a password reset link or code has been dispatched to your registered email and phone.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setIdentifier('');
                }}
                className="btn btn-sm"
                style={{
                  background: '#fff',
                  color: 'var(--color-nets-navy)',
                  border: '1px solid var(--color-nets-border)',
                  fontSize: '0.75rem'
                }}
              >
                Try Another Account
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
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

              <button
                type="submit"
                disabled={loading}
                className="btn btn-navy w-full"
                style={{ width: '100%' }}
              >
                <IconKey size={18} />
                {loading ? 'Sending Recovery Code...' : 'Send Recovery Code'}
                <IconArrowRight size={18} />
              </button>
            </form>
          )}

          <div className="mt-8 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
            <Link href={`/login?role=${role}`} className="fw-700 text-navy" style={{ color: 'var(--color-nets-navy)', textDecoration: 'none' }}>
              &larr; Return to Portal Login
            </Link>
            <Link href="/register" className="fw-700 text-navy" style={{ color: 'var(--color-nets-navy)', textDecoration: 'none' }}>
              Activate Your Portal Account &rarr;
            </Link>
          </div>
        </MotionRise>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading Recovery Portal...</div>}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
