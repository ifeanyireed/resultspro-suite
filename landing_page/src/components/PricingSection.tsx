'use client';

import { useState, useEffect } from 'react';
import styles from '@/app/(marketing)/pricing/Pricing.module.css';
import ScrollReveal from '@/components/ScrollReveal';
import Link from 'next/link';

const planTypes = ['School', 'Family', 'Academy', 'Agent'];
const parsePrice = (priceStr: string) => parseInt(priceStr.replace(/[^0-9]/g, ''), 10) || 0;

const plans: Record<string, any[]> = {
  School: [
    {
      name: 'FREE',
      price: '₦0',
      monthly_price: 0,
      annual_price: 0,
      period: 'forever',
      features: [
        'Up to 500 Active Students & 50 Teachers (1 Campus)',
        'CampusPRO Core (Admissions, Attendance & Website CMS)',
        'ResultsPRO Core (CA1/CA2, Broadsheets & Report Cards)',
        '100 Monthly AI Credits + 5 GB Storage',
        'Scratch Cards, Tutor Sessions & World Packs Pay-As-You-Go',
      ],
      cta: 'Start Free (Up to 500 Students)',
      highlight: false,
      redirectUrl: '/onboard/school',
    },
    {
      name: 'SCHOOL PRO',
      price: '₦65,000',
      monthly_price: 65000,
      annual_price: 156000,
      period: 'per term',
      features: [
        '501–2,000 Active Students & 300 Teachers (1 Campus)',
        'Full 21-Module CampusPRO ERP (Bursary, HR/Payroll, Timetable, Library & Fleet)',
        'ResultsPRO AI OCR, Audit & Comments (1,000 Monthly AI Credits)',
        'PuzzlePRO Ad-Free White-Label iFrame Embed & ClassroomPRO School Studio',
        'Custom Institutional Domain (portal.school.edu.ng) & 25 GB Storage',
      ],
      cta: 'Deploy School Pro',
      highlight: true,
      redirectUrl: '/onboard/school',
    },
    {
      name: 'ENTERPRISE',
      price: '₦180,000',
      monthly_price: 180000,
      annual_price: 432000,
      period: 'per term',
      features: [
        'Unlimited Students, Teachers & Multi-Campus Branches',
        'Cross-Branch CampusPRO Analytics & Consolidated Bursary Telemetry',
        'Voice AI Command Center + Voicebip PSTN Integration',
        '5,000 Monthly AI Credits & 100 GB Storage (2 GB Max/File)',
        'Dedicated Account Manager & Priority SLA',
      ],
      cta: 'Go Enterprise',
      highlight: false,
      redirectUrl: '/onboard/school',
    },
  ],
  Family: [
    {
      name: 'FREE',
      price: '₦0',
      monthly_price: 0,
      annual_price: 0,
      period: 'forever',
      features: [
        '1 Child / Student Profile',
        'ResultsPRO Parent Portal & ScholarsNG Mobile App',
        'PuzzlePRO World 1 Preview & ClassroomPRO Free Notes',
        'ExamsPRO Free Practice Tier',
      ],
      cta: 'Join Free',
      highlight: false,
      redirectUrl: '/onboard/parent',
    },
    {
      name: 'FAMILY PLUS',
      price: '₦5,000',
      monthly_price: 5000,
      annual_price: 50000,
      period: 'per month',
      features: [
        'Up to 5 Children / Wards under One Account',
        'PuzzlePRO Full Access (All 6 Worlds / 636 Quests, Ad-Free)',
        'ClassroomPRO Study Packs, Offline Sync & AI Voice Tutor',
        'ExamsPRO Premium + ICAN Prep & Parent AI Result Interpreter',
      ],
      cta: 'Choose Family Plus',
      highlight: true,
      redirectUrl: '/onboard/parent',
    },
  ],
  Academy: [
    {
      name: 'ACADEMY PLUS',
      price: '₦15,000',
      monthly_price: 15000,
      annual_price: 150000,
      period: 'per month',
      features: [
        'Standalone CoursesPRO BuilderOS Cohort LMS (Up to 500 Learners & 10 Courses)',
        'No Hosted Media Quota (0 GB) — Embed External Videos (YouTube, Vimeo, Loom)',
        '200 Monthly AI Credits + Custom Academy Domain & Certificates',
        'BYO Payment Gateway or Managed DVA Split Settlement',
        'Isolated from CampusPRO',
      ],
      cta: 'Start Academy Plus',
      highlight: false,
      redirectUrl: '/coursespro',
    },
    {
      name: 'ACADEMY PRO',
      price: '₦35,000',
      monthly_price: 35000,
      annual_price: 350000,
      period: 'per month',
      features: [
        'Standalone CoursesPRO BuilderOS Cohort LMS (Up to 1,000 Learners & 25 Courses)',
        '25 GB Protected S3 Video & Media Storage (500 MB Max/File)',
        '500 Monthly AI Credits + Custom Academy Domain & Certificates',
        'BYO Payment Gateway or Managed DVA Split Settlement',
        'Isolated from CampusPRO',
      ],
      cta: 'Launch Academy Pro',
      highlight: true,
      redirectUrl: '/coursespro',
    },
    {
      name: 'ENTERPRISE',
      price: '₦180,000',
      monthly_price: 180000,
      annual_price: 432000,
      period: 'per term',
      features: [
        'Unlimited Learners & Unlimited Courses',
        '100 GB Protected S3 Storage (2 GB Max/File)',
        'White-Label Certificates & Custom Domain',
        'Dedicated Account Manager & Priority SLA',
      ],
      cta: 'Go Enterprise',
      highlight: false,
      redirectUrl: '/demo',
    },
  ],
  Agent: [
    {
      name: 'AGENT PARTNER',
      price: '₦0',
      monthly_price: 0,
      annual_price: 0,
      period: 'forever',
      features: [
        'Free to Join — Zero Monthly Subscription Fee',
        'Dedicated Agent Portal & Referral Tracking Links',
        'Earn Recurring Commissions on School Pro & Enterprise Signups',
        'Direct Bank Payouts from Verified Ledger',
      ],
      cta: 'Become an Agent (Free)',
      highlight: true,
      redirectUrl: '/onboard/agent',
    },
  ],
};

export default function PricingSection({ initialTab = 'School' }: { initialTab?: string }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [dbPlans, setDbPlans] = useState<Record<string, any[]>>(plans);
  const [loading, setLoading] = useState(false);
  const [isAnnual, setIsAnnual] = useState(false);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const USERS_API = process.env.NEXT_PUBLIC_USERS_API || '';
        const res = await fetch(`${USERS_API}/api/v1/billing/plans`);
        if (res.ok) {
          const responseData = await res.json();
          const data = responseData.plans || responseData || [];
          if (Array.isArray(data) && data.length > 0) {
            const grouped: Record<string, any[]> = { School: [], Family: [], Academy: [], Agent: [...plans.Agent] };
            data.forEach((p: any) => {
              const cat = p.category || 'School';
              if (grouped[cat] !== undefined && cat !== 'Agent') {
                const isTermPlan = (p.period || '').toLowerCase().includes('term');
                const basePrice = p.monthly_price || p.price || 0;
                grouped[cat].push({
                  name: p.name,
                  monthly_price: basePrice,
                  annual_price: p.annual_price || (isTermPlan ? Math.round(basePrice * 3 * 0.8) : basePrice * 11),
                  currency: p.currency === 'USD' ? '$' : '₦',
                  period: p.period || 'per month',
                  features:
                    typeof p.features === 'string' && p.features.startsWith('[')
                      ? JSON.parse(p.features)
                      : p.features || [],
                  cta: p.cta_text || p.ctaText || 'Get Started',
                  highlight: p.highlight,
                  redirectUrl: p.redirect_url
                });
              }
            });
            setDbPlans((prev) => ({
              School: grouped['School'].length > 0 ? grouped['School'] : prev.School,
              Family: grouped['Family'].length > 0 ? grouped['Family'] : prev.Family,
              Academy: grouped['Academy'].length > 0 ? grouped['Academy'] : prev.Academy,
              Agent: prev.Agent,
            }));
          }
        }
      } catch (err) {
        console.error('Failed to fetch plans', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPlans();
  }, []);

  const isSchoolTab = activeTab === 'School';

  return (
    <section className="section section-white pt-24 md:pt-32 pb-24 md:pb-32">
      <div className="w-full px-6 md:px-16 lg:px-24 mx-auto">
        <ScrollReveal animation="fade-up">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-[var(--color-nets-navy)] mb-4">
              ScholarsNG Suite &amp; Ecosystem Bundle Plans
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Unlock all 5 specialist applications—ResultsPRO, ClassroomPRO, TutorsPRO, PuzzlePRO, and CampusPRO—under a unified subscription tailored to schools, families, and agents.
            </p>
          </div>
          <div className={styles.tabs}>
            {planTypes.map((type) => (
              <button
                key={type}
                className={`${styles.tab} ${activeTab === type ? styles.active : ''}`}
                onClick={() => setActiveTab(type)}
              >
                {type === 'School' ? 'ScholarsNG School Plans' : `${type} Plans`}
              </button>
            ))}
          </div>

          <div className="flex justify-center items-center mt-8 mb-4 space-x-4">
            <span className={`text-sm font-semibold ${!isAnnual ? 'text-navy' : 'text-slate-400'}`}>
              {isSchoolTab ? 'Per Term (4 Months)' : 'Monthly'}
            </span>
            <button
              onClick={() => setIsAnnual(!isAnnual)}
              className="relative inline-flex h-6 w-12 items-center rounded-full bg-navy transition-colors focus:outline-none"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  isAnnual ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
            <span className={`text-sm font-semibold ${isAnnual ? 'text-navy' : 'text-slate-400'}`}>
              {isSchoolTab ? 'Full Session (3 Terms)' : 'Annually'}{' '}
              <span className="text-xs text-[#FBBC04] font-bold ml-1">
                {isSchoolTab ? '(Save 20%)' : '(Save 8%)'}
              </span>
            </span>
          </div>
        </ScrollReveal>

        <div className={styles.grid}>
          {loading && (
            <div className="col-span-1 md:col-span-3 flex justify-center py-12">
              <div className="w-8 h-8 border-4 border-blue border-t-transparent rounded-full animate-spin"></div>
            </div>
          )}
          {!loading &&
            dbPlans[activeTab as keyof typeof plans] &&
            dbPlans[activeTab as keyof typeof plans].map((plan, i) => {
              const rawMonthly =
                plan.monthly_price !== undefined ? plan.monthly_price : parsePrice(plan.price || '0');
              const isTermPlan = String(plan.period || '').toLowerCase().includes('term');
              const discountedTermPrice = Math.round(rawMonthly * 0.8);
              const rawAnnual =
                plan.annual_price !== undefined
                  ? plan.annual_price
                  : isTermPlan
                  ? discountedTermPrice * 3
                  : rawMonthly * 11;
              const currency = plan.currency || '₦';

              const displayPrice = isTermPlan
                ? isAnnual
                  ? `${currency}${discountedTermPrice.toLocaleString()}`
                  : `${currency}${rawMonthly.toLocaleString()}`
                : isAnnual
                ? `${currency}${rawAnnual.toLocaleString()}`
                : `${currency}${rawMonthly.toLocaleString()}`;

              const displayPeriod =
                plan.period === 'forever' || plan.period === 'first term'
                  ? plan.period
                  : plan.period === 'per diet'
                  ? 'per diet (6 months)'
                  : isTermPlan
                  ? 'per term'
                  : isAnnual
                  ? 'per year'
                  : 'per month';

              return (
                <ScrollReveal
                  key={plan.name}
                  animation="fade-up"
                  delay={i * 100}
                  className={styles.revealWrapper}
                >
                  <div className={`${styles.card} ${plan.highlight ? styles.highlight : ''}`}>
                    {plan.highlight && <div className={styles.badge}>Most Popular</div>}
                    <div className={styles.planHeader}>
                      <div className={styles.planName}>{plan.name}</div>
                      <div className={styles.planPrice}>
                        {displayPrice}
                        {displayPeriod !== 'forever' && (
                          <span className={styles.period}> / {displayPeriod}</span>
                        )}
                      </div>
                      {isTermPlan && isAnnual && rawMonthly > 0 && (
                        <div className="text-xs font-semibold text-emerald-600 mt-2">
                          Billed {currency}
                          {rawAnnual.toLocaleString()} per 3-term session
                        </div>
                      )}
                    </div>
                    <ul className={styles.featureList}>
                      {plan.features.map((feature: string, idx: number) => (
                        <li key={idx} className={styles.featureItem}>
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={styles.check}
                          >
                            <polyline points="20 6 9 17 4 12"></polyline>
                          </svg>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={
                        plan.redirectUrl ||
                        (activeTab === 'School'
                          ? '/onboard/school'
                          : activeTab === 'Family'
                          ? '/onboard/parent'
                          : activeTab === 'Academy'
                          ? '/coursespro'
                          : '/onboard/agent')
                      }
                      className={`btn ${plan.highlight ? 'btn-primary' : 'btn-outline'} w-full mt-auto`}
                    >
                      {plan.cta}
                    </Link>
                  </div>
                </ScrollReveal>
              );
            })}
        </div>

        <div className="mt-12 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-5 text-center text-sm text-slate-600 max-w-4xl mx-auto">
          <span className="font-bold text-slate-900">Pay-As-You-Go Add-Ons:</span>{' '}
          ResultsPRO Scratch Card Batches · ExamsPRO Coin &amp; ICAN Packs · TutorsPRO Session Blocks · Voice AI Minutes · Extra AI Credits.
        </div>
      </div>
    </section>
  );
}
