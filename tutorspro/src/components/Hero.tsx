"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IconCheck, IconPlayerPlay as IconPlay } from '@tabler/icons-react';
import { motion } from 'framer-motion';

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
  }
};

const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const } }
};

const slideInRight = {
  hidden: { opacity: 0, x: 40 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const, delay: 0.4 } }
};

const Hero = () => {
  const router = useRouter();
  const [subject, setSubject] = useState('Mathematics');
  const [level, setLevel] = useState('secondary');

  const handleTutorSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (subject) params.set('subject', subject);
    if (level) params.set('level', level);
    router.push(`/tutors?${params.toString()}`);
  };

  return (
    <section
      id="hero"
      aria-label="Hero — TutorsPRO"
      style={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        background: 'var(--color-nets-navy-dark)',
        marginTop: '-72px'
      }}
    >
      {/* ── Full-bleed background photo ── */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
        <img
          src="/photo09.jpeg"
          alt="TutorsPRO Live Tutoring"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
          loading="eager"
        />
        {/* Cinematic overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(105deg, rgba(13,16,96,0.95) 0%, rgba(13,16,96,0.72) 48%, rgba(13,16,96,0.15) 100%)',
        }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(13,16,96,0.65) 0%, transparent 40%)' }} />
        {/* Gold accent — thin left rule */}
        <div aria-hidden style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px',
          background: 'var(--color-nets-red)',
          zIndex: 10,
        }} />
      </div>

      {/* ── Content ── */}
      <div
        className="container-nets"
        style={{
          position: 'relative', zIndex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(12, 1fr)',
          gap: '2rem',
          alignItems: 'center',
          paddingTop: '10rem',
          paddingBottom: '4rem',
          flex: 1
        }}
      >
        {/* ── Left — Editorial headline ── */}
        <motion.div
          style={{ gridColumn: 'span 12' }}
          className="lg:col-span-7"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
        >
          {/* Overline */}
          <motion.div variants={staggerItem} style={{ marginBottom: '1.5rem' }}>
            <span className="overline-dark">
              Vetted 1-on-1 Private Tutoring &amp; Live Virtual Classroom
            </span>
          </motion.div>

          {/* Headline — editorial split */}
          <motion.h1 variants={staggerItem} className="fw-300" style={{ 
            color: '#fff', 
            marginBottom: '1rem', 
            fontSize: 'clamp(2.5rem, 3.8vw, 3.65rem)', 
            lineHeight: '1.1',
            letterSpacing: '-0.02em',
          }}>
            Master Every Subject
            <br />
            <em style={{ fontStyle: 'normal', fontWeight: 700, color: '#FBBC04' }}>With Vetted 1-on-1</em>
            <br />
            <span style={{ color: 'rgba(255,255,255,0.88)' }}>Live Tutors.</span>
          </motion.h1>

          {/* Body */}
          <motion.p variants={staggerItem} style={{ 
            maxWidth: '560px', 
            marginBottom: '2rem', 
            fontSize: '1.125rem', 
            color: 'rgba(255,255,255,0.8)',
            lineHeight: '1.6'
          }}>
            Book verified specialists for Primary, Secondary, WAEC, JAMB, SAT, and Coding. Learn in an interactive live classroom with a shared whiteboard, session recordings, and clear progress reports for parents.
          </motion.p>

          {/* CTAs */}
          <motion.div variants={staggerItem} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '2rem', alignItems: 'center' }}>
            <Link href="/tutors" className="btn btn-red btn-lg">
              Find a Tutor
            </Link>
            <Link href="#product-tour" className="btn btn-outline-white btn-lg">
              <IconPlay size={16} />
              See Product Demos
            </Link>
          </motion.div>

          {/* Trust badges & checkmark features */}
          <motion.div variants={staggerItem} style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.85)' }}>
              <IconCheck size={15} strokeWidth={1.75} color="#FBBC04" />
              <span>100% Vetted Subject Experts</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.85)' }}>
              <IconCheck size={15} strokeWidth={1.75} color="#FBBC04" />
              <span>Live Video &amp; Whiteboard</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.85)' }}>
              <IconCheck size={15} strokeWidth={1.75} color="#FBBC04" />
              <span>Parent Progress Reports</span>
            </div>
          </motion.div>
        </motion.div>

        {/* ── Right — Quick Tutor Match card ── */}
        <motion.div
          style={{ gridColumn: 'span 12', display: 'flex' }}
          className="lg:col-span-5 lg:col-start-8 lg:justify-end justify-center"
          variants={slideInRight}
          initial="hidden"
          animate="visible"
        >
          <div
            id="quote"
            style={{
              width: '100%',
              maxWidth: '420px',
              background: 'rgba(13,16,96,0.85)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '4px',
              padding: '1.5rem',
              backdropFilter: 'blur(16px)',
              boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
              marginTop: '1.5rem'
            }}
          >
            <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '1.25rem' }}>
              <div className="overline-dark" style={{ marginBottom: '0.5rem' }}>Instant Tutor Match</div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#fff', letterSpacing: '-0.01em' }}>
                Find Your Perfect Tutor
              </h2>
            </div>

            <form onSubmit={handleTutorSearch} aria-label="Find Tutor" style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div>
                <label className="field-label-dark">Subject or Exam</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="input-dark"
                  style={{ padding: '0.625rem 1rem', width: '100%', backgroundColor: '#0D1060' }}
                >
                  <option value="Mathematics">Mathematics &amp; Further Maths</option>
                  <option value="Sciences">Sciences (Physics, Chemistry, Biology)</option>
                  <option value="English">English &amp; Languages</option>
                  <option value="Exam Prep">WAEC, NECO, JAMB &amp; SAT Prep</option>
                  <option value="Coding">Coding &amp; Digital Skills</option>
                </select>
              </div>

              <div>
                <label className="field-label-dark">Student Level</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="input-dark"
                  style={{ padding: '0.625rem 1rem', width: '100%', backgroundColor: '#0D1060' }}
                >
                  <option value="primary">Primary School (Basic 1–6)</option>
                  <option value="secondary">Secondary School (JSS 1 – SSS 3)</option>
                  <option value="university">University / Undergraduate</option>
                  <option value="professional">Professional Certification</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="submit" className="btn btn-red" style={{ width: '100%', justifyContent: 'center', border: 'none', cursor: 'pointer' }}>
                  Search Verified Tutors
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
