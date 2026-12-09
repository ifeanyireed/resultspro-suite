"use client";

import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MotionRise, MotionStagger } from "@/components/ScrollRiseProvider";
import { IconSearch as Search, IconFilter as Filter, IconStar as Star, IconMapPin as MapPin, IconLoader2 as Loader2, IconX as X } from '@tabler/icons-react';
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

interface Tutor {
  id: string;
  name: string;
  bio: string;
  headline?: string;
  subjects: string[];
  rating: number;
  reviewCount: number;
  total_reviews?: number;
  hourlyRate: number;
  hourly_rate?: number;
  avatar: string;
  location: string;
  isVerified: boolean;
  is_verified?: boolean;
}

export default function TutorsPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [bookingTutor, setBookingTutor] = useState<Tutor | null>(null);

  const handleBookClick = (tutor: Tutor) => {
    if (isAuthenticated) {
      router.push("/student/find-tutor");
      return;
    }
    setBookingTutor(tutor);
  };

  useEffect(() => {
    fetchTutors();
  }, []);

  const fetchTutors = async () => {
    try {
      setLoading(true);
      const res = await api.get("/public/tutors");
      setTutors(res.data.tutors || []);
    } catch (err) {
      console.error("Failed to fetch public tutors:", err);
      setTutors([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredTutors = tutors.filter(tutor => {
    const tutorName = tutor.name || "Anonymous Tutor";
    let tutorSubjects = tutor.subjects || [];
    
    // Fallback: If the backend hasn't updated yet and returns a JSON string instead of an array
    if (typeof tutorSubjects === 'string') {
      try {
        tutorSubjects = JSON.parse(tutorSubjects);
      } catch (e) {
        tutorSubjects = [];
      }
    }

    return (
      tutorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (Array.isArray(tutorSubjects) && tutorSubjects.some(s => typeof s === 'string' && s.toLowerCase().includes(searchTerm.toLowerCase())))
    );
  });

  return (
    <main className="min-h-screen bg-light" style={{ background: 'var(--color-nets-light)' }}>
      <Navbar />
      
      {/* Navy Hero Section */}
      <section className="bg-navy text-white relative overflow-hidden" style={{ background: 'var(--color-nets-navy-dark)', paddingTop: '10rem', paddingBottom: '6rem', marginTop: '-72px' }}>
        <div aria-hidden className="absolute inset-0 z-0 opacity-20">
          <img src="/photo07.jpeg" alt="" className="w-full h-full object-cover" />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background: "linear-gradient(105deg, rgba(13,16,96,0.96) 0%, rgba(13,16,96,0.82) 55%, rgba(13,16,96,0.65) 100%)",
          }}
        />
        <div className="container-nets relative z-10">
          <MotionRise className="max-w-3xl">
            <div className="overline-dark" style={{ marginBottom: '1.25rem' }}>Our Tutors</div>
            <h1 className="fw-300 text-white" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)', lineHeight: 1.1, marginBottom: '1.5rem' }}>
              Find Your Perfect <br /><span style={{ fontWeight: 700, color: 'var(--color-nets-red)' }}>Tutor.</span>
            </h1>
            <p className="text-body-lg text-white/75">
              Browse our directory of top-rated educators, check their verified credentials, and book a session today to accelerate your learning.
            </p>
          </MotionRise>
        </div>
      </section>

      <section className="section-py">
        <div className="container-nets">
           {/* Filters & Search */}
           <MotionRise className="flex flex-col md:flex-row gap-4 mb-12">
             <div className="flex-1 relative">
               <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
               <input 
                 type="text" 
                 placeholder="Search by name or subject..."
                 className="w-full bg-white shadow-sm border border-gray-200 rounded-2xl py-4 pl-12 pr-4 text-navy placeholder:text-gray-400 focus:outline-none focus:border-green-500 transition-colors"
                 value={searchTerm}
                 onChange={(e) => setSearchTerm(e.target.value)}
               />
             </div>
             <button className="flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-white shadow-sm border border-gray-200 text-gray-600 hover:text-navy hover:bg-slate-50 transition-colors">
               <Filter className="w-5 h-5" />
               <span>Filters</span>
             </button>
           </MotionRise>

           {/* Tutor Grid */}
           {loading ? (
             <div className="flex items-center justify-center py-12">
                <Loader2 className="w-12 h-12 text-navy animate-spin" />
             </div>
           ) : filteredTutors.length === 0 ? (
             <div className="text-center text-muted py-12">No tutors found. Try adjusting your search keywords.</div>
           ) : (
             <MotionStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
               {filteredTutors.map((tutor, idx) => {
                 const tName = tutor.name || "Anonymous Tutor";
                 const tAvatar = tutor.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(tName)}&background=0D1060&color=fff`;
                 const tRate = tutor.hourlyRate || tutor.hourly_rate || 0;
                 const tLocation = tutor.location || "Online";
                 const tReviews = tutor.reviewCount || tutor.total_reviews || 0;
                 
                 let tSubjects = tutor.subjects || [];
                 if (typeof tSubjects === 'string') {
                   try { tSubjects = JSON.parse(tSubjects); } catch (e) { tSubjects = []; }
                 }
                 if (!Array.isArray(tSubjects)) tSubjects = [];

                 return (
                 <MotionRise key={tutor.id} delay={(idx % 6) * 0.06} className="bg-white rounded-sm shadow-sm hover:shadow-card-lg transition-shadow overflow-hidden flex flex-col border border-gray-200">
                    <div className="relative h-48 overflow-hidden bg-nets-light flex items-center justify-center border-b border-gray-200">
                      <img 
                        src={tAvatar} 
                        alt={tName} 
                        className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                      {(tutor.isVerified || tutor.is_verified) && (
                        <div className="absolute top-4 left-4">
                          <span className="bg-white/90 backdrop-blur-sm text-navy text-xs fw-600 px-3 py-1 rounded-sm flex items-center gap-1">
                            <Star size={12} className="text-amber fill-current" /> Verified
                          </span>
                        </div>
                      )}
                      <div className="absolute top-4 right-4 bg-navy/90 text-white text-xs fw-600 px-3 py-1 rounded-sm shadow-sm backdrop-blur-sm">
                        ₦{tRate.toLocaleString()} <span className="text-white/70 fw-400">/hr</span>
                      </div>
                    </div>
                    
                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex items-center justify-between text-xs text-muted mb-3">
                        <span className="flex items-center gap-1">
                          <MapPin size={14} /> {tLocation}
                        </span>
                        <span className="flex items-center gap-1">
                          <Star size={14} className="text-amber fill-current" /> {tutor.rating} ({tReviews})
                        </span>
                      </div>
                      <h2 className="text-xl fw-600 mb-3 text-navy leading-tight">
                        {tName}
                      </h2>
                      <p className="text-sm text-muted mb-6 flex-1 line-clamp-3">
                        {tutor.bio || tutor.headline}
                      </p>

                      <div className="flex flex-wrap gap-2 mb-6">
                        {tSubjects.map((sub: string, i: number) => (
                          <span key={i} className="px-2 py-1 bg-nets-light border border-gray-200 text-[10px] fw-600 text-muted rounded-sm">
                            {sub}
                          </span>
                        ))}
                      </div>
                      
                      <div className="mt-auto pt-4 border-t border-gray-200">
                        <button
                          type="button"
                          onClick={() => handleBookClick(tutor)}
                          className="btn btn-outline-navy w-full text-center block cursor-pointer"
                          style={{ padding: '0.75rem', fontSize: '0.875rem' }}
                        >
                          Book Now
                        </button>
                      </div>
                    </div>
                 </MotionRise>
                 );
               })}
             </MotionStagger>
           )}
        </div>
      </section>

      {bookingTutor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setBookingTutor(null)}
        >
          <div
            className="bg-white text-navy rounded-2xl shadow-2xl max-w-md w-full p-6 md:p-8 relative border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setBookingTutor(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-navy transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="overline mb-2">Book a Session</div>
            <h3 className="text-2xl fw-600 text-navy mb-2">
              Book {bookingTutor.name || "this tutor"}
            </h3>
            <p className="text-sm text-muted mb-6">
              Sign in to your account to schedule a lesson, or create a new account to get started.
            </p>
            <div className="flex flex-col gap-3">
              <Link
                href="/login"
                className="btn btn-navy w-full text-center block"
                style={{ padding: '0.85rem', fontSize: '0.95rem' }}
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="btn btn-outline-navy w-full text-center block"
                style={{ padding: '0.85rem', fontSize: '0.95rem' }}
              >
                Create Account (Sign Up)
              </Link>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}
