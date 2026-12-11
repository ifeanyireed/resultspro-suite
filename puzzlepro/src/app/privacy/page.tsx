import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MotionRise } from '@/components/ScrollRiseProvider';
import { IconLock, IconMail, IconPhone, IconMapPin } from '@tabler/icons-react';

export const metadata: Metadata = {
  title: 'Privacy Policy | PuzzlePRO — ResultsPro Edu Suite',
  description:
    'PuzzlePRO Privacy Policy outlining child safety guarantees, COPPA compliance, data protection, and contact details.',
};

export default function PrivacyPage() {
  const sections = [
    { id: 'commitment', title: '1. Commitment to Child Privacy' },
    { id: 'information-collected', title: '2. Information We Collect' },
    { id: 'use-of-information', title: '3. How We Use Information' },
    { id: 'advertising-policy', title: '4. Third-Party Ads & Controls' },
    { id: 'data-security', title: '5. Data Security & Storage' },
    { id: 'parent-rights', title: '6. Parent & Educator Rights' },
    { id: 'cookies', title: '7. Cookies & Session Storage' },
    { id: 'changes', title: '8. Changes to Privacy Policy' },
    { id: 'contact', title: '9. Contact Our Privacy Team' },
  ];

  return (
    <main
      className="public-page min-h-screen bg-light flex flex-col"
      style={{ background: 'var(--color-nets-light)' }}
    >
      <SiteHeader />

      {/* Navy Hero Section */}
      <section
        className="bg-navy text-white relative overflow-hidden"
        style={{
          background: 'var(--color-nets-navy-dark)',
          paddingTop: '10rem',
          paddingBottom: '4.5rem',
          marginTop: '-72px',
        }}
      >
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(13,16,96,0.98) 0%, rgba(26,31,168,0.85) 100%)',
          }}
        />
        <MotionRise className="container-nets relative z-10">
          <div className="overline-dark" style={{ marginBottom: '1rem' }}>
            COPPA Aligned &amp; Kid-Safe Guaranteed
          </div>
          <h1
            className="fw-300 tracking-tight text-white"
            style={{ fontSize: 'clamp(2.5rem, 4vw, 3.75rem)', lineHeight: 1.08 }}
          >
            Privacy{' '}
            <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>Policy.</span>
          </h1>
          <p className="text-sm text-muted-light mt-4">
            Last Updated: August 2026 • Your privacy and child safety are our highest priority at ResultsPro.
          </p>
        </MotionRise>
      </section>

      {/* Document Body */}
      <section className="section-py bg-white border-b border-gray-200 flex-1">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Sticky Table of Contents */}
            <MotionRise delay={0.05} className="lg:col-span-4 hidden lg:block sticky top-24">
              <div className="nets-card p-6 space-y-4">
                <h3 className="text-xs fw-700 uppercase tracking-wider text-navy flex items-center gap-2">
                  <IconLock className="w-4 h-4" />
                  <span>Privacy Topics</span>
                </h3>
                <nav className="space-y-1 text-xs">
                  {sections.map((s) => (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      className="block py-2 px-3 rounded-sm text-muted hover:text-navy hover:bg-nets-light transition fw-500"
                    >
                      {s.title}
                    </a>
                  ))}
                </nav>
              </div>
            </MotionRise>

            {/* Legal Content */}
            <MotionRise delay={0.1} className="lg:col-span-8 nets-card p-6 sm:p-10 space-y-10 text-gray-700 text-sm leading-relaxed">
              <section id="commitment" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  1. Commitment to Child Privacy
                </h2>
                <p>
                  At <strong>PuzzlePro</strong> (operated by <strong>ResultsPro</strong>), we build educational software designed for children, schools, and families. Protecting young learners&apos; personal data is fundamental to everything we do. We comply fully with the Children’s Online Privacy Protection Act (COPPA) and Nigeria Data Protection Regulation (NDPR).
                </p>
              </section>

              <section id="information-collected" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  2. Information We Collect
                </h2>
                <p>
                  We limit data collection to the minimum required to provide an engaging and educational experience:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-gray-700">
                  <li><strong>Student Accounts:</strong> Student nicknames, assigned avatar choices, group IDs, and exercise progress (stars, block solutions, level completions). We do not require real student names or personal emails for children.</li>
                  <li><strong>Educator &amp; Parent Accounts:</strong> Name, contact email address, school/family organization name, and optional phone number for administrative billing and session management.</li>
                  <li><strong>Technical Telemetry:</strong> Anonymized browser type and device parameters to ensure smooth rendering of the game canvas.</li>
                </ul>
              </section>

              <section id="use-of-information" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  3. How We Use Information
                </h2>
                <p>Information collected on PuzzlePro is strictly used to:</p>
                <ul className="list-disc pl-5 space-y-1.5 text-gray-700">
                  <li>Save game state, level progress, and unlocked achievements across device sessions.</li>
                  <li>Provide classroom analytics to teachers and progress dashboards to parents.</li>
                  <li>Enforce subscription limits and administrative account features.</li>
                  <li>Ensure platform security and technical stability.</li>
                </ul>
              </section>

              <section id="advertising-policy" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  4. Third-Party Ads &amp; Controls
                </h2>
                <p>
                  PuzzlePro does <strong>NOT</strong> display targeted behavioural advertising to students. Optional Google Ads integration is strictly managed via administrator toggles on an organization level, compliant with <code>ads.txt</code> standards and COPPA ad restrictions.
                </p>
              </section>

              <section id="data-security" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  5. Data Security &amp; Storage
                </h2>
                <p>
                  We employ industry-standard encryption (TLS/HTTPS) for all data in transit and isolated database microservices for user credentials and progress state. Regular backups and access audits ensure user data remains confidential and secure.
                </p>
              </section>

              <section id="parent-rights" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  6. Parent &amp; Educator Rights
                </h2>
                <p>Parents and authorized educators have the absolute right to:</p>
                <ul className="list-disc pl-5 space-y-1.5 text-gray-700">
                  <li>Review the personal information stored for their child or student.</li>
                  <li>Request immediate deletion or modification of student progress data.</li>
                  <li>Refuse further collection or maintenance of student credentials.</li>
                </ul>
              </section>

              <section id="cookies" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  7. Cookies &amp; Session Storage
                </h2>
                <p>
                  PuzzlePro uses essential local session tokens and functional cookies strictly to maintain user login state and game sound preferences. We do not use cross-site tracking cookies.
                </p>
              </section>

              <section id="changes" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  8. Changes to Privacy Policy
                </h2>
                <p>
                  If we make material changes to how we collect or use student information, we will notify registered educators and parents via email and update the notice on our website homepage.
                </p>
              </section>

              <section id="contact" className="space-y-4 border-t border-gray-200 pt-6">
                <h2 className="text-xl fw-700 text-navy">9. Contact Our Privacy Team</h2>
                <p>
                  If you have questions or concerns regarding our privacy practices or COPPA compliance, please contact ResultsPro:
                </p>
                <div className="bg-nets-light p-5 rounded-sm border border-gray-200 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2.5 text-gray-700">
                    <IconMapPin className="w-4 h-4 text-navy shrink-0" />
                    <span><strong>Address:</strong> 4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-gray-700">
                    <IconPhone className="w-4 h-4 text-navy shrink-0" />
                    <span><strong>Phone:</strong> +234 803 542 8870</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-gray-700">
                    <IconMail className="w-4 h-4 text-navy shrink-0" />
                    <span><strong>Email:</strong> hello@resultspro.ng</span>
                  </div>
                </div>
              </section>
            </MotionRise>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
