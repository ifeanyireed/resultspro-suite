"use client";

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import Cookies from 'js-cookie';
import { useAuthStore } from '@/store/useAuthStore';
import api from '@/lib/api';
import { getUnreadCount } from '@/lib/notifications.api';
import { IconBell as Bell } from '@tabler/icons-react';

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const isLanding = pathname === "/";
  
  const { user, isAuthenticated, token } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [featureFlags, setFeatureFlags] = useState<Record<string, string>>({});
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    fetchFeatureFlags();

    const handleScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    const activeToken = token || Cookies.get('token');
    if (isAuthenticated && activeToken && !activeToken.startsWith('demo-jwt-')) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => {
        clearInterval(interval);
        window.removeEventListener('scroll', handleScroll);
      };
    }
    
    setUnreadCount(0);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isAuthenticated, token]);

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

    const getDashboardUrl = () => '/dashboard';

  const navItems = [
    { label: 'Practice', href: '/practice', enabled: true },
    { label: 'Live Games', href: '/live', enabled: featureFlags['live_games_enabled'] !== 'false' },
    { label: 'Battle Mode', href: '/battle-mode', enabled: featureFlags['battle_mode_enabled'] !== 'false' },
    { label: 'Leaderboard', href: '/leaderboard', enabled: true },
    { label: 'AI Tutor', href: '/study-assistant', enabled: isAuthenticated },
    { label: 'Admin', href: '/admin/dashboard', enabled: isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'MODERATOR') },
  ].filter(i => i.enabled);

  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <>
      <div aria-hidden style={{ height: '72px', width: '100%', flexShrink: 0, display: 'block' }} />
      <header
        role="banner"
        style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
          height: '72px',
          display: 'flex', alignItems: 'center',
          background: isLanding ? (scrolled ? '#1e3a8a' : 'transparent') : (scrolled ? 'rgba(255,255,255,0.95)' : '#ffffff'), backdropFilter: isLanding ? 'none' : 'blur(8px)',
          boxShadow: isLanding ? (scrolled ? '0 1px 0 rgba(255,255,255,0.06)' : 'none') : '0 1px 0 rgba(0,0,0,0.05)',
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
        }}
      >
        <div className="container-nets" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>

          {/* Logo */}
          <Link href="/" aria-label="ExamsPRO" style={{ display: 'flex', alignItems: 'center', flexShrink: 0, transition: 'opacity 0.2s ease' }} onMouseEnter={e => e.currentTarget.style.opacity = '0.8'} onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
            <img src="/logo.png" alt="ExamsPRO Logo" style={{ height: '56px', width: 'auto', objectFit: 'contain' }} />
            <span style={{ marginLeft: '12px', fontSize: '1.25rem', fontWeight: 900, color: isLanding ? 'white' : '#1e3a8a', letterSpacing: '-0.05em' }}>ExamsPRO</span>
          </Link>

          {/* Desktop nav */}
          <nav aria-label="Primary Desktop" style={{ gap: '2.5rem', alignItems: 'center' }} className="nav-desktop">
            {mounted ? (
              navItems.map(l => {
                const active = isActive(l.href);
                return (
                  <Link 
                    key={l.label} 
                    href={l.href} 
                    className="nav-link" 
                    style={{ 
                      color: active ? "var(--color-nets-red)" : (isLanding ? "white" : "#1e3a8a"),
                      fontWeight: active ? 700 : 500
                    }}
                  >
                    {l.label}
                  </Link>
                );
              })
            ) : (
              <div style={{ display: 'flex', gap: '2.5rem' }}>
                <div style={{ width: '60px', height: '20px', background: isLanding ? 'rgba(255,255,255,0.1)' : 'var(--color-nets-blue-light)', borderRadius: '4px' }} />
                <div style={{ width: '80px', height: '20px', background: isLanding ? 'rgba(255,255,255,0.1)' : 'var(--color-nets-blue-light)', borderRadius: '4px' }} />
                <div style={{ width: '70px', height: '20px', background: isLanding ? 'rgba(255,255,255,0.1)' : 'var(--color-nets-blue-light)', borderRadius: '4px' }} />
              </div>
            )}
            
            {/* Always show a red primary action button at the end of nav links */}
            {mounted && !isAuthenticated && (
              <Link href="/signup" className="btn btn-red" style={{ padding: '0.5rem 1.25rem', fontSize: '0.875rem', border: 'none', cursor: 'pointer', textDecoration: 'none' }}>
                Sign Up Free
              </Link>
            )}
          </nav>

          {/* Desktop actions (Auth/Profile) */}
          <div style={{ alignItems: 'center', gap: '1.25rem' }} className="nav-desktop-actions">
            {mounted && !isAuthenticated ? (
              <Link href="/login" className="btn btn-red btn-sm" style={{ textDecoration: 'none' }}>
                Log In
              </Link>
            ) : mounted && isAuthenticated ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <Link href={getDashboardUrl()} className="btn btn-red btn-sm" style={{ textDecoration: 'none' }}>
                  My Account
                </Link>
                <Link href="/notifications" style={{ position: 'relative', color: isLanding ? 'rgba(255,255,255,0.6)' : '#64748b', transition: 'color 0.2s' }} onMouseEnter={e => e.currentTarget.style.color = isLanding ? 'white' : '#1e3a8a'} onMouseLeave={e => e.currentTarget.style.color = isLanding ? 'rgba(255,255,255,0.6)' : '#64748b'}>
                  <Bell style={{ width: '20px', height: '20px' }} />
                  {unreadCount > 0 && (
                    <span style={{ position: 'absolute', top: '-4px', right: '-4px', width: '16px', height: '16px', background: 'var(--color-nets-red)', color: '#0D1060', fontSize: '10px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link href={getDashboardUrl()} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.2 }}>
                    <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: isLanding ? 'white' : '#1e3a8a' }}>{user?.coinBalance}</span>
                    <span style={{ fontSize: '0.625rem', fontWeight: 700, color: isLanding ? 'rgba(255,255,255,0.5)' : '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Coins</span>
                  </div>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', overflow: 'hidden', border: isLanding ? '2px solid rgba(255,255,255,0.2)' : '2px solid var(--color-nets-blue-light)', flexShrink: 0 }}>
                    <Image src={user?.avatarUrl || "/avatars/character1.jpg"} alt={user?.name || "Student"} width={32} height={32} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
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
              <span key={i} style={{ display: 'block', width: '24px', height: '2px', background: isLanding ? '#fff' : '#1e3a8a', borderRadius: '1px' }} />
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
                zIndex: 300, background: '#1e3a8a',
                display: 'flex', flexDirection: 'column', padding: '2rem',
                overflowY: 'auto'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem', flexShrink: 0 }}>
                <Link href="/" onClick={() => setMobileOpen(false)} style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
                  <img src="/logo.png" alt="ExamsPRO Logo" style={{ height: '56px', width: 'auto', objectFit: 'contain' }} />
                  <span style={{ marginLeft: '12px', fontSize: '1.25rem', fontWeight: 900, color: isLanding ? 'white' : '#1e3a8a', letterSpacing: '-0.05em' }}>ExamsPRO</span>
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
                        background: active ? 'rgba(251, 188, 4, 0.08)' : 'transparent',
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
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
                    <Link href="/signup" onClick={() => setMobileOpen(false)} className="btn btn-red" style={{ width: '100%', justifyContent: 'center', padding: '1rem', border: 'none', cursor: 'pointer', textDecoration: 'none', textAlign: 'center' }}>
                      Sign Up Free
                    </Link>
                    <Link href="/login" onClick={() => setMobileOpen(false)} className="btn btn-outline-white" style={{ width: '100%', justifyContent: 'center', padding: '1rem', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', cursor: 'pointer', textDecoration: 'none', textAlign: 'center', borderRadius: '4px' }}>
                      Log In
                    </Link>
                  </div>
                ) : (
                  <Link href={getDashboardUrl()} onClick={() => setMobileOpen(false)} className="btn btn-red" style={{ width: '100%', justifyContent: 'center', padding: '1rem', border: 'none', cursor: 'pointer', textDecoration: 'none', textAlign: 'center' }}>
                    My Account
                  </Link>
                )}

                {/* Contact Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <a href="mailto:hello@resultspro.ng" style={{ fontSize: '0.875rem', color: '#fff', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ color: isLanding ? 'rgba(255,255,255,0.5)' : '#64748b' }}>Email</span> hello@resultspro.ng
                  </a>
                  <div style={{ fontSize: '0.875rem', color: '#fff', display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <span style={{ color: isLanding ? 'rgba(255,255,255,0.5)' : '#64748b' }}>HQ</span> 
                    <span>4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria</span>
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
