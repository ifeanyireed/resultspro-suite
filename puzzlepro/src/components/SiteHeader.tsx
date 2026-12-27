'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { IconMenu2, IconX, IconSparkles } from '@tabler/icons-react';
import { getCdnUrl } from '@/utils/cdn';

export const SiteHeader: React.FC = () => {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  const navItems = [
    { label: 'Home', href: '/' },
    { label: 'Code Studio', href: '/studio' },
    { label: 'Student Codes', href: '/codes' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Contact', href: '/contact' },
  ];

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : Boolean(pathname && pathname.startsWith(href));

  return (
    <>
      <div aria-hidden style={{ height: '72px', width: '100%', flexShrink: 0, display: 'block' }} />
      <header
        role="banner"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: '72px',
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          transition: 'background 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease',
          background: scrolled || mobileOpen ? 'var(--color-nets-navy-dark)' : 'transparent',
          borderBottom: scrolled ? '1px solid rgba(255,255,255,0.08)' : '1px solid transparent',
          backdropFilter: scrolled ? 'blur(12px)' : 'none',
          WebkitBackdropFilter: scrolled ? 'blur(12px)' : 'none',
        }}
      >
        <div
          className="container-nets"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}
        >
          {/* Brand Logo */}
          <Link
            href="/"
            aria-label="PuzzlePRO Home"
            style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', flexShrink: 0 }}
          >
            <Image
              src="/logo.png"
              alt="PuzzlePRO Logo"
              width={40}
              height={40}
              className="object-contain shrink-0"
              priority
            />
            <div style={{ marginLeft: '12px', display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
              <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#ffffff', letterSpacing: '-0.03em' }}>
                PuzzlePRO
              </span>
              <span
                style={{
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  color: '#FBBC04',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  marginTop: '2px',
                }}
              >
                RESULTSPRO EDU SUITE
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary Navigation" className="nav-desktop" style={{ gap: '2rem', alignItems: 'center' }}>
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={active ? 'nav-link active' : 'nav-link'}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="nav-desktop-actions" style={{ alignItems: 'center', gap: '1rem' }}>
            <Link
              href="/controls"
              style={{
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'rgba(255,255,255,0.85)',
                textDecoration: 'none',
              }}
            >
              Sign In
            </Link>
            <Link
              href="/onboard"
              style={{
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'rgba(255,255,255,0.85)',
                textDecoration: 'none',
              }}
            >
              Get Started
            </Link>
            <Link href="/studio" className="btn btn-red btn-sm" style={{ textDecoration: 'none' }}>
              <IconSparkles className="w-4 h-4" />
              <span>Start Coding</span>
            </Link>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            className="nav-mobile-toggle"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileOpen}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.18)',
              color: '#ffffff',
              borderRadius: '4px',
              width: '40px',
              height: '40px',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {mobileOpen ? <IconX className="w-5 h-5" /> : <IconMenu2 className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden"
          style={{
            position: 'fixed',
            top: '72px',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 99,
            background: 'var(--color-nets-navy-dark)',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            padding: '1.5rem',
            overflowY: 'auto',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  style={{
                    padding: '0.875rem 1rem',
                    borderRadius: '4px',
                    fontSize: '1rem',
                    fontWeight: active ? 700 : 500,
                    color: active ? '#FBBC04' : '#ffffff',
                    background: active ? 'rgba(255,255,255,0.08)' : 'transparent',
                    textDecoration: 'none',
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingTop: '1.25rem' }}>
              <Link
                href="/controls"
                onClick={() => setMobileOpen(false)}
                className="btn btn-outline-white"
                style={{ width: '100%' }}
              >
                Sign In
              </Link>
              <Link
                href="/onboard"
                onClick={() => setMobileOpen(false)}
                className="btn btn-outline-white"
                style={{ width: '100%' }}
              >
                Get Started / Onboard
              </Link>
              <Link
                href="/studio"
                onClick={() => setMobileOpen(false)}
                className="btn btn-red"
                style={{ width: '100%' }}
              >
                <IconSparkles className="w-4 h-4" />
                <span>Start Coding Quests</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
