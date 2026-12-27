'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getCdnUrl } from '@/utils/cdn';

const footerSections = [
  {
    title: 'Platform',
    links: [
      { label: 'Code Studio', href: '/studio' },
      { label: 'Student Access Codes', href: '/codes' },
      { label: 'School Portal', href: '/controls' },
      { label: 'Family Portal', href: '/controls' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Setup & Onboarding', href: '/onboard' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About PuzzlePRO', href: '/' },
      { label: 'Admin Controls', href: '/controls' },
      { label: 'Contact & FAQ', href: '/contact' },
    ],
  },
  {
    title: 'Legal & Safety',
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms & Conditions', href: '/terms' },
      { label: 'COPPA Child Safety', href: '/privacy#commitment' },
    ],
  },
];

export const SiteFooter: React.FC = () => {
  const linkStyle: React.CSSProperties = {
    fontSize: '0.875rem',
    color: 'rgba(255,255,255,0.58)',
    transition: 'color 0.15s ease',
    textDecoration: 'none',
  };

  return (
    <footer
      id="footer"
      role="contentinfo"
      style={{ background: 'var(--color-nets-navy-dark)', color: '#ffffff', marginTop: 'auto' }}
    >
      {/* Top accent bar */}
      <div style={{ height: '3px', background: 'var(--color-nets-navy)' }} />

      <div className="container-nets" style={{ paddingTop: '5rem', paddingBottom: '4rem' }}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Brand Column */}
          <div className="lg:col-span-5">
            <Link
              href="/"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.875rem', marginBottom: '1.5rem', textDecoration: 'none' }}
            >
              <Image
                src="/logo.png"
                alt="PuzzlePRO Logo"
                width={48}
                height={48}
                className="object-contain shrink-0"
              />
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 900, color: '#ffffff', letterSpacing: '-0.03em' }}>
                  PuzzlePRO
                </span>
                <span
                  style={{
                    fontSize: '0.625rem',
                    fontWeight: 700,
                    color: '#FBBC04',
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    marginTop: '3px',
                  }}
                >
                  RESULTSPRO EDU SUITE
                </span>
              </div>
            </Link>

            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.875rem', lineHeight: 1.65, marginBottom: '2rem', maxWidth: '380px' }}>
              ResultsPRO&apos;s gamified coding platform for kids. Master 636 exercises across Scratch Blocks, HTML, CSS, JavaScript, and Python through interactive story adventures.
            </p>

            {[
              { label: 'Email', value: 'hello@resultspro.ng' },
              { label: 'Phone', value: '+234 806 702 8859' },
              { label: 'Office', value: '4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria' },
            ].map((c) => (
              <div key={c.label} style={{ display: 'flex', gap: '1rem', marginBottom: '0.625rem', alignItems: 'flex-start' }}>
                <span
                  style={{
                    fontSize: '0.625rem',
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    color: 'var(--color-nets-red)',
                    textTransform: 'uppercase',
                    width: '56px',
                    flexShrink: 0,
                    paddingTop: '2px',
                  }}
                >
                  {c.label}
                </span>
                <span style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.68)' }}>{c.value}</span>
              </div>
            ))}
          </div>

          {/* Nav Columns */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-8">
            {footerSections.map((sec) => (
              <div key={sec.title}>
                <h3
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    letterSpacing: '0.15em',
                    textTransform: 'uppercase',
                    color: 'rgba(255,255,255,0.38)',
                    marginBottom: '1.25rem',
                  }}
                >
                  {sec.title}
                </h3>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.875rem', padding: 0, margin: 0 }}>
                  {sec.links.map((lk) => (
                    <li key={lk.label}>
                      <Link
                        href={lk.href}
                        style={linkStyle}
                        onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
                        onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.58)')}
                      >
                        {lk.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <div
          className="container-nets"
          style={{
            paddingTop: '1.5rem',
            paddingBottom: '1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.8125rem' }}>
            © {new Date().getFullYear()} PuzzlePRO · ResultsPro Edu Suite. All rights reserved.
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Link
              href="/privacy"
              style={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.38)', textDecoration: 'none' }}
            >
              Privacy Policy
            </Link>
            <span style={{ color: 'rgba(255,255,255,0.2)', fontSize: '0.75rem' }}>·</span>
            <Link
              href="/terms"
              style={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.38)', textDecoration: 'none' }}
            >
              Terms of Service
            </Link>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', fontSize: '0.8125rem' }}>
            {[
              { label: 'Facebook', href: 'https://facebook.com/resultsprong' },
              { label: 'Instagram', href: 'https://instagram.com/resultsprong' },
              { label: 'LinkedIn', href: 'https://linkedin.com/company/resultsprong' },
              { label: 'X.com', href: 'https://x.com/resultsprong' },
            ].map((soc, idx) => (
              <React.Fragment key={soc.label}>
                {idx > 0 && <span style={{ color: 'rgba(255,255,255,0.18)' }}>·</span>}
                <a
                  href={soc.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'rgba(255,255,255,0.4)', textDecoration: 'none' }}
                >
                  {soc.label}
                </a>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};
