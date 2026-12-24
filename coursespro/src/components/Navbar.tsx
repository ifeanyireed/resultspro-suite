"use client";

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import TenantLogo from './TenantLogo';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
// import api from '@/lib/api';
// import { getUnreadCount } from '@/lib/notifications.api';
import { IconBell as Bell } from '@tabler/icons-react';

interface NavbarProps {
  hideInstructorLink?: boolean;
  isPlatform?: boolean;
  tenantName?: string;
  tenantLogo?: string;
  darkLogoUrl?: string;
  flattenLogo?: boolean;
  contactEmail?: string;
  contactPhone?: string;
  contactLocation?: string;
}

export default function Navbar({ hideInstructorLink = false, isPlatform = false, tenantName, tenantLogo, darkLogoUrl, flattenLogo, contactEmail, contactPhone, contactLocation }: NavbarProps = {}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  
  const { isAuthenticated, user, token, logout } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [featureFlags, setFeatureFlags] = useState<Record<string, string>>({});
  const [unreadCount, setUnreadCount] = useState(0); const getUnreadCount = async () => 0; const api = { get: async (url: string) => ({ data: url.includes("feature") ? ({} as Record<string, string>) : { unread: 0 } as any }) };

  useEffect(() => {
    setMounted(true);
    fetchFeatureFlags();

    const handleScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    if (isAuthenticated) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => {
        clearInterval(interval);
        window.removeEventListener('scroll', handleScroll);
      };
    }
    
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isAuthenticated]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const fetchUnreadCount = async () => {
    try {
      const count = await getUnreadCount();
      setUnreadCount(count);
    } catch (err) {
      // silently fail
    }
  };

  const fetchFeatureFlags = async () => {
    try {
      const res = await api.get('/public/settings');
      setFeatureFlags(res.data);
    } catch (err) {
      // silently fail
    }
  };

  const navItems = isPlatform ? [
    { label: 'The Standard', href: '/the-standard', enabled: true },
    { label: 'Features', href: '/#features', enabled: true },
    { label: 'Pricing', href: '/pricing', enabled: true },
    { label: 'Store', href: '/store', enabled: true },
  ].filter(i => i.enabled) : [
    { label: 'The Standard', href: '/the-standard', enabled: true },
    { label: 'Cohorts', href: '/cohorts', enabled: true },
    { label: 'Store', href: '/store', enabled: true },
    { label: 'Become an Instructor', href: '/apply/mentor', enabled: !hideInstructorLink },
  ].filter(i => i.enabled);

  const isActive = (href: string) => pathname.startsWith(href) && href !== '/';

  const getDashboardUrl = () => {
    if (!user) return '/login';
    let roles: string[] = [];
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
        roles = JSON.parse(jsonPayload).roles || [];
      } catch (e) {}
    }
    
    if (user.isAdmin || roles.includes('tenant-admin') || roles.includes('superadmin') || roles.includes('platform-admin')) return '/admin';
    if (roles.includes('mentor')) return '/mentor';
    return '/dashboard';
  };

  return (
    <>
      <div aria-hidden style={{ height: '72px', width: '100%', flexShrink: 0, display: 'block' }} />
      <header
        role="banner"
        style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
          height: '72px',
          display: 'flex', alignItems: 'center',
          background: scrolled ? 'var(--color-nets-navy-dark)' : 'transparent',
          boxShadow: scrolled ? '0 1px 0 rgba(255,255,255,0.06)' : 'none',
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
        }}
      >
        <div className="container-nets" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>

          {/* Logo */}
          <Link href="/" aria-label="ExamsPRO" style={{ display: 'flex', alignItems: 'center', flexShrink: 0, transition: 'opacity 0.2s ease' }} onMouseEnter={e => e.currentTarget.style.opacity = '0.8'} onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
            <TenantLogo theme="dark" height={40} logoUrl={tenantLogo} darkLogoUrl={darkLogoUrl} flattenLogo={flattenLogo} tenantName={tenantName} />
            <span style={{ marginLeft: '12px', fontSize: '1.25rem', fontWeight: 900, color: 'white', letterSpacing: '-0.05em' }}>{tenantName || 'CoursesPRO'}</span>
          </Link>

          {/* Desktop nav */}
          <nav aria-label="Primary Desktop" style={{ gap: '2.5rem', alignItems: 'center' }} className="nav-desktop">
            {mounted ? (
              navItems.map(l => (
                <Link key={l.label} href={l.href} className="nav-link">{l.label}</Link>
              ))
            ) : (
              <div style={{ display: 'flex', gap: '2.5rem' }}>
                <div style={{ width: '60px', height: '20px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px' }} />
                <div style={{ width: '80px', height: '20px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px' }} />
                <div style={{ width: '70px', height: '20px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px' }} />
              </div>
            )}
            
            {/* Always show a red primary action button at the end of nav links */}
            {mounted && !isAuthenticated ? (
              <Link href={`mailto:${contactEmail || 'hello@resultspro.ng'}`} className="btn btn-red" style={{ padding: '0.5rem 1.25rem', fontSize: '0.875rem', border: 'none', cursor: 'pointer', textDecoration: 'none' }}>
                Talk to Us
              </Link>
            ) : null}
          </nav>

          {/* Desktop actions (Auth/Profile) */}
          <div style={{ alignItems: 'center', gap: '1.25rem' }} className="nav-desktop-actions">
            {mounted && !isAuthenticated ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <Link href="/login" className="nav-link" style={{ fontWeight: 600 }}>
                  Log In
                </Link>
                <Link href="/signup" className="btn btn-red btn-sm" style={{ textDecoration: 'none' }}>
                  Sign Up
                </Link>
              </div>
            ) : mounted && isAuthenticated ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <Link href={getDashboardUrl()} className="btn btn-red btn-sm" style={{ textDecoration: 'none' }}>
                  My Account
                </Link>
                <Link href="/notifications" style={{ position: 'relative', color: 'rgba(255,255,255,0.6)', transition: 'color 0.2s' }} onMouseEnter={e => e.currentTarget.style.color = 'white'} onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.6)'}>
                  <Bell style={{ width: '20px', height: '20px' }} />
                  {unreadCount > 0 && (
                    <span style={{ position: 'absolute', top: '-4px', right: '-4px', width: '16px', height: '16px', background: 'var(--color-nets-red)', color: 'white', fontSize: '10px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link href={getDashboardUrl()} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.2 }}>
                  </div>
                                    <img src={user?.avatarUrl || '/avatars/character4.jpg'} alt="Avatar" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }} />
                </Link>
              </div>
            ) : null}
          </div>

          {/* Mobile hamburger */}
          <button
            className="nav-mobile-toggle"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            style={{ background: 'none', border: 'none', padding: '0.5rem', flexDirection: 'column', gap: '5px', flexShrink: 0, cursor: 'pointer' }}
          >
            {[0,1,2].map(i => (
              <span key={i} style={{ display: 'block', width: '24px', height: '2px', background: '#fff', borderRadius: '1px' }} />
            ))}
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div key="ov" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
              onClick={() => setMobileOpen(false)}
              style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }} />

            <motion.div key="dr" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
              role="dialog" aria-modal aria-label="Navigation"
              style={{
                position: 'fixed', top: 0, right: 0, bottom: 0, width: '100%', maxWidth: '400px',
                zIndex: 300, background: 'var(--color-nets-navy-dark)',
                display: 'flex', flexDirection: 'column', padding: '2rem',
                overflowY: 'auto'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem', flexShrink: 0 }}>
                <Link href="/" onClick={() => setMobileOpen(false)} style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
                  <TenantLogo theme="dark" height={40} logoUrl={tenantLogo} darkLogoUrl={darkLogoUrl} flattenLogo={flattenLogo} tenantName={tenantName} />
                  <span style={{ marginLeft: '12px', fontSize: '1.25rem', fontWeight: 900, color: 'white', letterSpacing: '-0.05em' }}>{tenantName || 'CoursesPRO'}</span>
                </Link>
                <button onClick={() => setMobileOpen(false)} aria-label="Close menu"
                  style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', fontSize: '1.5rem', padding: '0.5rem', cursor: 'pointer' }}>✕</button>
              </div>

              <nav aria-label="Mobile Navigation" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {navItems.map((l, i) => {
                  const active = isActive(l.href);
                  const content = (
                    <motion.div
                      initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 + (i * 0.05), duration: 0.3, ease: 'easeOut' }}
                      style={{ 
                        padding: '1rem', 
                        fontSize: '1.25rem', 
                        fontWeight: active ? 600 : 500, 
                        color: active ? 'var(--color-nets-red)' : '#fff', 
                        borderLeft: active ? '3px solid var(--color-nets-red)' : '3px solid transparent',
                        background: active ? 'rgba(192, 39, 45, 0.05)' : 'transparent',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {l.label}
                    </motion.div>
                  )
                  return (
                    <Link key={l.label} href={l.href} onClick={() => setMobileOpen(false)} style={{ display: 'block', textDecoration: 'none' }}>
                      {content}
                    </Link>
                  )
                })}
              </nav>

              <motion.div 
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.3 }}
                style={{ marginTop: '2.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}
              >
                {!isAuthenticated ? (
                  <Link href={`mailto:${contactEmail || 'hello@resultspro.ng'}`} onClick={() => setMobileOpen(false)} className="btn btn-red" style={{ width: '100%', justifyContent: 'center', padding: '1rem', border: 'none', cursor: 'pointer', textDecoration: 'none', textAlign: 'center' }}>
                    Talk to Us
                  </Link>
                ) : (
                  <Link href={getDashboardUrl()} onClick={() => setMobileOpen(false)} className="btn btn-red" style={{ width: '100%', justifyContent: 'center', padding: '1rem', border: 'none', cursor: 'pointer', textDecoration: 'none', textAlign: 'center' }}>
                    My Account
                  </Link>
                )}

                {/* Contact Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <a href={`mailto:${contactEmail || 'hello@resultspro.ng'}`} style={{ fontSize: '0.875rem', color: '#fff', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ color: 'rgba(255,255,255,0.5)' }}>Email</span> {contactEmail || 'hello@resultspro.ng'}
                  </a>
                  <div style={{ fontSize: '0.875rem', color: '#fff', display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <span style={{ color: 'rgba(255,255,255,0.5)' }}>HQ</span> 
                    <span>{contactLocation || '4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria'}</span>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
