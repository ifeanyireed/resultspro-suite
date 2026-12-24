'use client';

import { 
  IconMail, 
  IconPhoneCall, 
  IconMapPin, 
  IconMessageCircle, 
  IconSend,
  IconShare,
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandX
} from '@tabler/icons-react';
import Link from 'next/link';
import { useState } from 'react';
import { MotionRise } from '@/components/ScrollRiseProvider';

export default function ContactPage() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('ScholarsNG Deployment');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus(null);
    try {
      const apiBase = (
        process.env.NEXT_PUBLIC_USERS_API ||
        'https://resultspro-service-users.onrender.com'
      ).replace(/\/+$/, '');
      const res = await fetch(`${apiBase}/api/v1/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email,
          subject,
          message,
          source: 'landing_page',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to send message. Please try again.');
      }
      setSubmitStatus({
        type: 'success',
        text: data?.message || 'Thank you for reaching out! A member of our team will get back to you shortly.',
      });
      setFirstName('');
      setLastName('');
      setEmail('');
      setMessage('');
    } catch (err: any) {
      setSubmitStatus({
        type: 'error',
        text: err?.message || 'Unable to send message right now. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-light" style={{ background: 'var(--color-nets-light)' }}>
      {/* Hero Section */}
      <section className="bg-navy text-white relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '12rem', paddingBottom: '8rem' }}>
        <div className="absolute top-0 left-0 w-[50%] h-[100%] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />
        
        <MotionRise className="container-nets relative z-10 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-sm fw-600 mb-6 backdrop-blur-sm text-blue-300 mx-auto">
            <IconMessageCircle size={16} />
            <span>Support & Partnerships</span>
          </div>
          <h1 className="fw-300 tracking-tight" style={{ fontSize: 'clamp(3rem, 5vw, 4.5rem)', lineHeight: 1.1, marginBottom: '1.5rem' }}>
            Let's build the <span style={{ fontWeight: 700, color: 'white' }}>future of education.</span>
          </h1>
          <p className="text-body-lg text-white/70 mt-6">
            Whether you're looking to deploy our infrastructure across your campuses, integrate our APIs, or simply say hello, our team is ready to assist you.
          </p>
        </MotionRise>
      </section>

      {/* Main Content */}
      <section className="section-py bg-light relative -mt-16 z-20">
        <div className="container-nets">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Contact Information Cards */}
            <MotionRise delay={0.08} className="lg:col-span-1 space-y-6">
              <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-6">
                  <IconMail size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2">Email Us</h3>
                <p className="text-muted text-sm mb-4">Our friendly team is here to help.</p>
                <div className="space-y-2">
                  <a href="mailto:hello@resultspro.ng" className="block text-navy fw-500 hover:text-blue-600 transition-colors">hello@resultspro.ng</a>
                  <a href="mailto:partners@resultspro.ng" className="block text-navy fw-500 hover:text-blue-600 transition-colors">partners@resultspro.ng</a>
                </div>
              </div>

              <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-6">
                  <IconPhoneCall size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2">Call Us</h3>
                <p className="text-muted text-sm mb-4">Mon-Fri from 8am to 5pm.</p>
                <a href="tel:+2348067028859" className="block text-navy fw-500 hover:text-emerald-600 transition-colors">+2348067028859</a>
              </div>

              <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
                <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center mb-6">
                  <IconMapPin size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2">Visit Us</h3>
                <p className="text-muted text-sm mb-4">Come say hello at our office HQ.</p>
                <address className="not-italic text-navy fw-500 leading-relaxed">
                  4th Floor, Tower C, Churchgate Plaza,<br />
                  Constitution Avenue, Central Business District,<br />
                  Abuja, Nigeria
                </address>
              </div>

              <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mb-6">
                  <IconShare size={24} />
                </div>
                <h3 className="text-xl fw-600 text-navy mb-2">Follow Us</h3>
                <p className="text-muted text-sm mb-4">
                  Connect across our verified channels <span className="text-navy fw-600">@resultsprong</span>
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <a 
                    href="https://facebook.com/resultsprong" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-600 text-xs fw-600 transition-colors border border-slate-100"
                    title="Facebook: @resultsprong"
                  >
                    <IconBrandFacebook size={16} />
                    <span>Facebook</span>
                  </a>
                  <a 
                    href="https://instagram.com/resultsprong" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-pink-50 text-slate-700 hover:text-pink-600 text-xs fw-600 transition-colors border border-slate-100"
                    title="Instagram: @resultsprong"
                  >
                    <IconBrandInstagram size={16} />
                    <span>Instagram</span>
                  </a>
                  <a 
                    href="https://linkedin.com/company/resultsprong" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-sky-50 text-slate-700 hover:text-sky-700 text-xs fw-600 transition-colors border border-slate-100"
                    title="LinkedIn: /company/resultsprong"
                  >
                    <IconBrandLinkedin size={16} />
                    <span>LinkedIn</span>
                  </a>
                  <a 
                    href="https://x.com/resultsprong" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-black text-xs fw-600 transition-colors border border-slate-100"
                    title="X.com: @resultsprong"
                  >
                    <IconBrandX size={16} />
                    <span>X.com</span>
                  </a>
                </div>
              </div>
            </MotionRise>

            {/* Contact Form */}
            <MotionRise delay={0.15} className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-200 p-8 sm:p-12">
              <h2 className="text-3xl fw-600 text-navy mb-2">Send us a message</h2>
              <p className="text-muted mb-8">Fill out the form below and we'll get back to you within 24 hours.</p>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                {submitStatus && (
                  <div
                    className={`rounded-xl px-4 py-3 text-sm font-medium border ${
                      submitStatus.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {submitStatus.text}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm fw-500 text-navy">First Name</label>
                    <input 
                      type="text" 
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Jane"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm fw-500 text-navy">Last Name</label>
                    <input 
                      type="text" 
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Doe"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm fw-500 text-navy">Email Address</label>
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jane@school.edu.ng"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm fw-500 text-navy">Subject / Area of Interest</label>
                  <select 
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  >
                    <option>ScholarsNG Deployment</option>
                    <option>ExamsPRO Partnership</option>
                    <option>General Inquiry</option>
                    <option>Technical Support</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm fw-500 text-navy">Message</label>
                  <textarea 
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us how we can help..."
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all resize-none"
                  ></textarea>
                </div>

                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="btn w-full flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed" 
                  style={{ backgroundColor: 'var(--color-nets-red)', color: '#0D1060', fontWeight: 700, padding: '1rem', fontSize: '1rem' }}
                >
                  {isSubmitting ? 'Sending...' : 'Send Message'}
                  {!isSubmitting && <IconSend size={18} />}
                </button>
              </form>
            </MotionRise>

          </div>
        </div>
      </section>
    </main>
  );
}
