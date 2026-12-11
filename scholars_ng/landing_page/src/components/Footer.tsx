"use client";

import Link from 'next/link';
import { IconBrandFacebook, IconBrandInstagram, IconBrandLinkedin, IconBrandX } from '@tabler/icons-react';
import { MotionRise } from './ScrollRiseProvider';

const footerSections = [
  {
    title: 'Specialist Apps',
    links: [
      { label: 'ResultsPRO Examination Portal', href: 'https://app.resultspro.ng', external: true },
      { label: 'ClassroomPRO Curriculum LMS',   href: 'https://classroom.resultspro.ng', external: true },
      { label: 'TutorsPRO 1-on-1 Mentorship',  href: 'https://tutors.resultspro.ng', external: true },
      { label: 'PuzzlePRO Coding Adventures',   href: 'https://games.resultspro.ng', external: true },
      { label: 'CampusPRO Institutional ERP',   href: '/#campuspro-tour', external: false },
    ],
  },
  {
    title: 'Platform',
    links: [
      { label: 'The Engine',                   href: '/#apps', external: false },
      { label: 'Smart School Webinar Series',  href: '/smart_school', external: false },
      { label: 'Institutional Power',          href: '/#why-us', external: false },
      { label: 'Role Workspaces',              href: '/#roles', external: false },
      { label: 'Campus Mobile App',            href: '/#mobile-app', external: false },
      { label: 'Subscription Plans',           href: '/#pricing', external: false },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Contact Support',              href: '/support', external: false },
      { label: 'Terms of Service',             href: '/terms', external: false },
      { label: 'Privacy Policy',               href: '/privacy', external: false },
    ],
  },
];

export default function Footer() {
  return (
    <footer id="contact" role="contentinfo" style={{ background: 'var(--color-nets-navy-dark)' }}>
      {/* Top accent */}
      <div style={{ height: '3px', background: 'var(--color-nets-navy)' }} />

      <div className="container-nets" style={{ paddingTop: '5rem', paddingBottom: '4rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '2rem' }}>

          {/* Brand */}
          <MotionRise style={{ gridColumn: 'span 12' }} className="lg:col-span-4">
            <Link href="/" style={{ display: 'inline-block', marginBottom: '1.5rem', transition: 'opacity 0.2s ease' }} onMouseEnter={e => e.currentTarget.style.opacity = '0.8'} onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
              <img src="/logo.png" alt="ScholarsNG Logo" style={{ height: '60px', width: 'auto', objectFit: 'contain' }} />
            </Link>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '2rem' }}>
              The Unified African Digital Campus Operating System. Orchestrating ResultsPRO, ClassroomPRO, TutorsPRO, PuzzlePRO, and CampusPRO into a single white-labeled institutional workspace under your school&apos;s own domain.
            </p>

            {/* Contact quick */}
            {[
              { label: 'Email',    value: 'hello@resultspro.ng', href: 'mailto:hello@resultspro.ng' },
              { label: 'Location', value: '4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria' },
            ].map(c => (
              <div key={c.label} style={{ display: 'flex', gap: '1rem', marginBottom: '0.625rem', alignItems: 'flex-start' }}>
                <span style={{
                  fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em',
                  color: 'var(--color-nets-red)', textTransform: 'uppercase',
                  width: '52px', flexShrink: 0, paddingTop: '1px',
                }}>{c.label}</span>
                {c.href ? (
                  <a href={c.href} style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.6)', textDecoration: 'none' }}>
                    {c.value}
                  </a>
                ) : (
                  <span style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.6)' }}>{c.value}</span>
                )}
              </div>
            ))}

            {/* Social Links (matching landing_page) */}
            <div className="flex items-center gap-3 mt-5 mb-2">
              <a
                href="https://facebook.com/resultsprong"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 hover:text-white transition-all text-white/80"
                aria-label="ResultsPRO on Facebook (@resultsprong)"
                title="Facebook: @resultsprong"
              >
                <IconBrandFacebook size={18} stroke={1.5} />
              </a>
              <a
                href="https://instagram.com/resultsprong"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 hover:text-white transition-all text-white/80"
                aria-label="ResultsPRO on Instagram (@resultsprong)"
                title="Instagram: @resultsprong"
              >
                <IconBrandInstagram size={18} stroke={1.5} />
              </a>
              <a
                href="https://linkedin.com/company/resultsprong"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 hover:text-white transition-all text-white/80"
                aria-label="ResultsPRO on LinkedIn (/company/resultsprong)"
                title="LinkedIn: /company/resultsprong"
              >
                <IconBrandLinkedin size={18} stroke={1.5} />
              </a>
              <a
                href="https://x.com/resultsprong"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 hover:text-white transition-all text-white/80"
                aria-label="ResultsPRO on X (@resultsprong)"
                title="X.com: @resultsprong"
              >
                <IconBrandX size={18} stroke={1.5} />
              </a>
            </div>
            <p className="text-xs text-white/50 tracking-wide">
              Follow us <span className="text-white/70 font-semibold">@resultsprong</span>
            </p>
          </MotionRise>

          {/* Nav columns */}
          <div
            style={{ gridColumn: 'span 12', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2rem' }}
            className="lg:col-span-7 lg:col-start-6"
          >
            {footerSections.map((sec, secIdx) => (
              <MotionRise key={sec.title} delay={(secIdx + 1) * 0.08}>
                <h3 style={{
                  fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.15em',
                  textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)',
                  marginBottom: '1.5rem',
                }}>
                  {sec.title}
                </h3>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.875rem', padding: 0, margin: 0 }}>
                  {sec.links.map(lk => {
                    const style = { fontSize: '0.875rem', color: 'rgba(255,255,255,0.5)', transition: 'color 0.15s ease', textDecoration: 'none' }
                    const onEnter = (e: React.MouseEvent<HTMLElement>) => (e.currentTarget.style.color = '#fff')
                    const onLeave = (e: React.MouseEvent<HTMLElement>) => (e.currentTarget.style.color = 'rgba(255,255,255,0.5)')
                    
                    return (
                      <li key={lk.label}>
                        {lk.external ? (
                          <a href={lk.href} target="_blank" rel="noopener noreferrer" style={style} onMouseEnter={onEnter} onMouseLeave={onLeave}>
                            {lk.label}
                          </a>
                        ) : (
                          <Link href={lk.href} style={style} onMouseEnter={onEnter} onMouseLeave={onLeave}>
                            {lk.label}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </MotionRise>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="container-nets" style={{
          paddingTop: '1.5rem', paddingBottom: '1.5rem',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexWrap: 'wrap', gap: '1rem',
        }}>
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.875rem' }}>
            © {new Date().getFullYear()} My School Academy.ng · All rights reserved
          </div>
          <div style={{ display: 'flex', gap: '0.25rem' }}>
            {[
              { label: 'Privacy Policy', href: '/privacy' },
              { label: 'Terms of Service', href: '/terms' },
            ].map((l, i) => (
              <span key={l.label} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                {i > 0 && <span style={{ color: 'rgba(255,255,255,0.15)', fontSize: '0.75rem' }}>·</span>}
                <Link href={l.href} style={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.25)', transition: 'color 0.15s', textDecoration: 'none' }}
                  onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.25)')}>
                  {l.label}
                </Link>
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '1.5rem' }}>
            <a href="https://x.com/resultsprong" target="_blank" rel="noopener noreferrer" aria-label="ResultsPRO on X (@resultsprong)"
              style={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.3)', transition: 'color 0.15s', textDecoration: 'none' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.7)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.3)')}>
              X (@resultsprong)
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
