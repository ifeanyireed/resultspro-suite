import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MotionRise } from '@/components/ScrollRiseProvider';
import { IconFileText, IconMail, IconPhone, IconMapPin } from '@tabler/icons-react';

export const metadata: Metadata = {
  title: 'Terms & Conditions | PuzzlePRO — ResultsPro Edu Suite',
  description:
    'PuzzlePRO Terms and Conditions detailing user accounts, subscription rules, content rights, acceptable use, and governing law.',
};

export default function TermsPage() {
  const sections = [
    { id: 'acceptance', title: '1. Acceptance of Terms' },
    { id: 'accounts', title: '2. User Accounts & Registration' },
    { id: 'subscriptions', title: '3. Subscriptions & Payment Terms' },
    { id: 'intellectual-property', title: '4. Intellectual Property Rights' },
    { id: 'acceptable-use', title: '5. Acceptable Code of Conduct' },
    { id: 'child-safety', title: '6. Child Safety & Educational Use' },
    { id: 'liability', title: '7. Limitation of Liability' },
    { id: 'termination', title: '8. Termination of Service' },
    { id: 'governing-law', title: '9. Governing Law & Dispute Resolution' },
    { id: 'contact', title: '10. Contact Information' },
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
            Legal Agreement
          </div>
          <h1
            className="fw-300 tracking-tight text-white"
            style={{ fontSize: 'clamp(2.5rem, 4vw, 3.75rem)', lineHeight: 1.08 }}
          >
            Terms &amp;{' '}
            <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>Conditions.</span>
          </h1>
          <p className="text-sm text-muted-light mt-4">
            Last Updated: August 2026 • Please read these terms carefully before using the PuzzlePRO platform.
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
                  <IconFileText className="w-4 h-4" />
                  <span>Table of Contents</span>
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
              <section id="acceptance" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  1. Acceptance of Terms
                </h2>
                <p>
                  Welcome to <strong>PuzzlePro</strong> (operated by <strong>ResultsPro</strong>). By accessing or using our websites, game applications, school portals, or parent dashboards, you agree to be bound by these Terms and Conditions and our Privacy Policy. If you do not agree to all of these terms, you may not access or use the platform.
                </p>
              </section>

              <section id="accounts" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  2. User Accounts &amp; Registration
                </h2>
                <p>
                  Accounts on PuzzlePro are categorized into Organization/School Accounts, Parent/Family Accounts, and Student Accounts:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-gray-700">
                  <li><strong>Educators &amp; Organizations:</strong> School administrators warrant that they have authorization to register students for educational purposes.</li>
                  <li><strong>Parents &amp; Guardians:</strong> Parents registering child accounts confirm they hold legal guardianship and consent to their child’s participation.</li>
                  <li><strong>Account Security:</strong> You are responsible for maintaining the confidentiality of your access codes and credentials.</li>
                </ul>
              </section>

              <section id="subscriptions" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  3. Subscriptions &amp; Payment Terms
                </h2>
                <p>
                  PuzzlePro offers tier-based subscriptions for individuals, families, and educational institutions:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-gray-700">
                  <li>Subscription limits (such as student roster caps and active world access) are centrally managed and enforced via <code>SubscriptionService</code>.</li>
                  <li>Subscription fees are billed in advance on a recurring monthly or annual basis unless cancelled prior to renewal.</li>
                  <li>Refunds are processed in accordance with our billing policy or at the discretion of ResultsPro customer support.</li>
                </ul>
              </section>

              <section id="intellectual-property" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  4. Intellectual Property Rights
                </h2>
                <p>
                  All 636 coding exercises, graphics, interactive canvases, artwork, audio effects, game engine software, logos, and curriculum materials are the exclusive property of ResultsPro. Users are granted a non-transferable, limited license to access content strictly for personal or classroom learning.
                </p>
              </section>

              <section id="acceptable-use" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  5. Acceptable Code of Conduct
                </h2>
                <p>
                  Users agree not to engage in any activity that compromises the security or integrity of PuzzlePro:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-gray-700">
                  <li>Attempting to reverse engineer, decompile, or extract the platform source code or API endpoints.</li>
                  <li>Bypassing access controls, subscription limits, or security filters.</li>
                  <li>Submitting inappropriate content, offensive usernames, or harmful code scripts.</li>
                </ul>
              </section>

              <section id="child-safety" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  6. Child Safety &amp; Educational Use
                </h2>
                <p>
                  PuzzlePro is designed specifically for children. We adhere strictly to COPPA guidelines. We do not display targeted third-party advertising to student accounts, and all interactive features are supervised by authorized school or family administrators.
                </p>
              </section>

              <section id="liability" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  7. Limitation of Liability
                </h2>
                <p>
                  To the maximum extent permitted by law, ResultsPro shall not be liable for any indirect, incidental, special, or consequential damages resulting from the use or inability to use the platform, server interruptions, or data loss.
                </p>
              </section>

              <section id="termination" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  8. Termination of Service
                </h2>
                <p>
                  ResultsPro reserves the right to suspend or terminate accounts that violate these Terms &amp; Conditions or engage in fraudulent activities, without prior notice.
                </p>
              </section>

              <section id="governing-law" className="space-y-3">
                <h2 className="text-xl fw-700 text-navy border-b border-gray-200 pb-2">
                  9. Governing Law &amp; Dispute Resolution
                </h2>
                <p>
                  These Terms and Conditions shall be governed by and construed in accordance with the laws of the Federal Republic of Nigeria. Any disputes arising under these terms shall be subject to the exclusive jurisdiction of the courts located in Abuja, Federal Capital Territory, Nigeria.
                </p>
              </section>

              <section id="contact" className="space-y-4 border-t border-gray-200 pt-6">
                <h2 className="text-xl fw-700 text-navy">10. Contact Information</h2>
                <p>
                  For any legal inquiries, clarification on these Terms, or support requests, please contact ResultsPro:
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
