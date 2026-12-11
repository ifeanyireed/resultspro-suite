'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { getCdnUrl } from '@/utils/cdn';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import { sendContactForm } from '@/services/api';
import {
  IconMail,
  IconPhone,
  IconMapPin,
  IconClock,
  IconSend,
  IconCheck,
  IconChevronDown,
  IconSchool,
  IconUsers,
} from '@tabler/icons-react';

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    category: 'General Inquiry',
    message: '',
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) return;

    setLoading(true);
    setFormError('');
    const res = await sendContactForm(formData);
    setLoading(false);

    if (res && res.success) {
      setSubmitted(true);
    } else {
      setFormError(res?.error || 'Failed to dispatch email. Please try again.');
    }
  };

  const faqs = [
    {
      q: 'How do I register a school or classroom for PuzzlePro?',
      a: 'You can visit our School Portal (/schools) or complete the onboarding wizard (/onboard). Alternatively, call us at +234 803 542 8870 or email hello@resultspro.ng for bulk student licensing and custom school setup.',
    },
    {
      q: 'Is PuzzlePro suitable for complete beginners with no prior coding experience?',
      a: 'Yes! World 1 begins with visual Block Coding requiring zero typing. Kids learn fundamental sequencing, turning, and logic before advancing to HTML, CSS, JavaScript, and Python.',
    },
    {
      q: 'How do parents manage and track child progress?',
      a: 'Parents can log into the Families Portal (/families) to manage child sub-accounts, view star progress across all 636 exercises, and generate access codes.',
    },
    {
      q: 'Is PuzzlePro safe for children and free from external ads?',
      a: 'PuzzlePro is 100% COPPA compliant and kid-safe. Advertising toggles and student permissions are strictly controlled by school and organization administrators.',
    },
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
          paddingBottom: '5.5rem',
          marginTop: '-72px',
        }}
      >
        <div aria-hidden className="absolute inset-0 z-0 opacity-20">
          <img src={getCdnUrl('/photo02.jpeg')} alt="" className="w-full h-full object-cover" />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.84) 55%, rgba(13,16,96,0.65) 100%)',
          }}
        />
        <div className="container-nets relative z-10 text-center">
          <MotionRise className="max-w-3xl mx-auto space-y-5">
            <div className="overline-dark justify-center">We Are Here to Help</div>
            <h1
              className="fw-300 text-white"
              style={{ fontSize: 'clamp(2.5rem, 4.5vw, 4rem)', lineHeight: 1.08 }}
            >
              Let&apos;s Start a{' '}
              <span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>
                Conversation.
              </span>
            </h1>
            <p className="text-body-lg mx-auto" style={{ color: 'rgba(255,255,255,0.78)', maxWidth: '600px' }}>
              Have questions about school licensing, curriculum integration, or need technical assistance with your family account? Send us a message or reach out directly.
            </p>
          </MotionRise>
        </div>
      </section>

      {/* White Section: Contact Grid */}
      <section className="section-py bg-white border-b border-gray-200">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left: Contact Details & Portal Links */}
            <MotionRise delay={0.05} className="lg:col-span-5 space-y-6">
              <div className="nets-card p-6 sm:p-8 space-y-6">
                <div className="space-y-1.5 border-b border-gray-200 pb-4">
                  <div className="overline">Direct Support</div>
                  <h2 className="text-2xl fw-600 text-gray-900">Contact Information</h2>
                  <p className="text-xs text-muted">
                    Reach out to the ResultsPro / PuzzlePRO support team.
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-sm bg-nets-light border border-gray-200 flex items-center justify-center shrink-0">
                      <IconMapPin className="w-5 h-5" style={{ color: 'var(--color-nets-navy)' }} />
                    </div>
                    <div>
                      <h3 className="text-xs fw-700 uppercase tracking-wider text-gray-900">Office Address</h3>
                      <p className="text-sm text-muted mt-1 leading-relaxed">
                        4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-sm bg-nets-light border border-gray-200 flex items-center justify-center shrink-0">
                      <IconPhone className="w-5 h-5" style={{ color: 'var(--color-nets-navy)' }} />
                    </div>
                    <div>
                      <h3 className="text-xs fw-700 uppercase tracking-wider text-gray-900">Phone / WhatsApp</h3>
                      <a href="tel:+2348035428870" className="text-sm fw-600 text-navy hover:underline mt-1 block">
                        +234 803 542 8870
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-sm bg-nets-light border border-gray-200 flex items-center justify-center shrink-0">
                      <IconMail className="w-5 h-5" style={{ color: 'var(--color-nets-navy)' }} />
                    </div>
                    <div>
                      <h3 className="text-xs fw-700 uppercase tracking-wider text-gray-900">Email Address</h3>
                      <a href="mailto:hello@resultspro.ng" className="text-sm fw-600 text-navy hover:underline mt-1 block">
                        hello@resultspro.ng
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-sm bg-nets-light border border-gray-200 flex items-center justify-center shrink-0">
                      <IconClock className="w-5 h-5" style={{ color: 'var(--color-nets-navy)' }} />
                    </div>
                    <div>
                      <h3 className="text-xs fw-700 uppercase tracking-wider text-gray-900">Support Hours</h3>
                      <p className="text-sm text-muted mt-1">
                        Monday – Friday (8:00 AM – 6:00 PM WAT)
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Portal Shortcuts */}
              <div className="nets-card p-6 space-y-4">
                <h3 className="text-xs fw-700 uppercase tracking-wider text-gray-900">
                  Looking for Portal Access?
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    href="/schools"
                    className="p-3.5 rounded-sm bg-nets-light border border-gray-200 hover:border-[#0D1060] text-gray-800 flex items-center gap-2.5 text-sm fw-600 transition"
                  >
                    <IconSchool className="w-4 h-4 text-navy shrink-0" />
                    <span>School Portal</span>
                  </Link>
                  <Link
                    href="/families"
                    className="p-3.5 rounded-sm bg-nets-light border border-gray-200 hover:border-[#0D1060] text-gray-800 flex items-center gap-2.5 text-sm fw-600 transition"
                  >
                    <IconUsers className="w-4 h-4 text-navy shrink-0" />
                    <span>Family Portal</span>
                  </Link>
                </div>
              </div>
            </MotionRise>

            {/* Right: Interactive Contact Form */}
            <MotionRise delay={0.1} className="lg:col-span-7 nets-card p-6 sm:p-10 space-y-6">
              <div className="space-y-1.5 border-b border-gray-200 pb-4">
                <div className="overline">Message Us</div>
                <h2 className="text-2xl fw-600 text-gray-900">Send Us a Message</h2>
                <p className="text-xs text-muted">
                  Fill in your details below and our team will get back to you within 24 hours.
                </p>
              </div>

              {submitted ? (
                <div className="py-10 px-6 text-center space-y-4 bg-emerald-50 border border-emerald-200 rounded-sm">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                    <IconCheck className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl fw-600 text-gray-900">Message Sent Successfully!</h3>
                  <p className="text-sm text-muted max-w-md mx-auto">
                    Thank you for contacting PuzzlePRO. A representative will review your message and reply to{' '}
                    <strong className="text-navy">{formData.email}</strong> shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({
                        name: '',
                        email: '',
                        phone: '',
                        category: 'General Inquiry',
                        message: '',
                      });
                    }}
                    className="btn btn-navy btn-sm"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {formError && (
                    <div className="p-4 rounded-sm bg-red-50 border border-red-200 text-red-700 text-xs fw-600">
                      {formError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs fw-700 uppercase tracking-wider text-gray-700 mb-2">
                      Inquiry Type
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full h-12 bg-nets-light border border-gray-300 rounded-sm px-4 text-sm text-gray-900 focus:outline-none focus:border-[#0D1060] focus:bg-white"
                    >
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="School Partnership & Licensing">School Partnership &amp; Licensing</option>
                      <option value="Family Account & Progress Support">Family Account &amp; Progress Support</option>
                      <option value="Technical Support">Technical Support</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs fw-700 uppercase tracking-wider text-gray-700 mb-2">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Sarah Johnson"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full h-12 bg-nets-light border border-gray-300 rounded-sm px-4 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#0D1060] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs fw-700 uppercase tracking-wider text-gray-700 mb-2">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full h-12 bg-nets-light border border-gray-300 rounded-sm px-4 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#0D1060] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs fw-700 uppercase tracking-wider text-gray-700 mb-2">
                      Phone / WhatsApp Number (Optional)
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. +234 803 542 8870"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full h-12 bg-nets-light border border-gray-300 rounded-sm px-4 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#0D1060] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs fw-700 uppercase tracking-wider text-gray-700 mb-2">
                      Message *
                    </label>
                    <textarea
                      required
                      rows={5}
                      placeholder="Tell us how we can help you..."
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full bg-nets-light border border-gray-300 rounded-sm p-4 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#0D1060] focus:bg-white resize-none"
                    />
                  </div>

                  <button type="submit" disabled={loading} className="btn btn-red w-full">
                    <IconSend className="w-4 h-4" />
                    <span>{loading ? 'Sending Message...' : 'Submit Message'}</span>
                  </button>
                </form>
              )}
            </MotionRise>
          </div>
        </div>
      </section>

      {/* Light Gray Section: FAQ Accordion */}
      <section className="section-py bg-light border-b border-gray-200">
        <div className="container-nets">
          <MotionRise className="text-center max-w-2xl mx-auto mb-12">
            <div className="overline justify-center" style={{ marginBottom: '0.75rem' }}>
              FAQ
            </div>
            <h2 className="text-d4 fw-400 text-gray-900">Frequently Asked Questions</h2>
          </MotionRise>

          <MotionStagger className="max-w-3xl mx-auto space-y-4">
            {faqs.map((faq, i) => (
              <MotionRise key={i} delay={i * 0.05} className="nets-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full p-5 sm:p-6 text-left fw-600 text-gray-900 text-base flex items-center justify-between gap-4 cursor-pointer focus:outline-none"
                >
                  <span>{faq.q}</span>
                  <IconChevronDown
                    className={`w-5 h-5 text-navy shrink-0 transition-transform ${
                      openFaq === i ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-5 sm:px-6 pb-5 pt-3 text-muted text-sm leading-relaxed border-t border-gray-100">
                    {faq.a}
                  </div>
                )}
              </MotionRise>
            ))}
          </MotionStagger>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
