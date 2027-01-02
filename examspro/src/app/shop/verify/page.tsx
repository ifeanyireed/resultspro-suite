"use client";

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { IconCircleCheck as CheckCircle2, IconCircleX as XCircle, IconLoader2 as Loader2, IconArrowRight as ArrowRight, IconShieldCheck as ShieldCheck, IconCoins as Coins } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { getUsersApiBase } from '@/lib/auth/jwt';
import { getStoredAccessToken } from '@/lib/auth/clientSession';
import { useAuthStore } from '@/store/useAuthStore';
import Navbar from '@/components/Navbar';
import { MotionRise } from '@/components/ScrollRiseProvider';

// Separate component to handle search params
function VerifyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reference = searchParams.get('reference');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [details, setDetails] = useState<{ packName?: string, coins?: number, error?: string }>({});
  const { fetchUser } = useAuthStore();

  useEffect(() => {
    if (!reference) {
      setStatus('error');
      setDetails({ error: 'No reference found' });
      return;
    }

    const verify = async () => {
      try {
        const USERS_API = getUsersApiBase();
        const token = Cookies.get('token') || getStoredAccessToken();
        if (USERS_API && token) {
          const centralRes = await fetch(`${USERS_API}/api/v1/checkout/sessions/${encodeURIComponent(reference)}/verify`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            }
          });
          if (centralRes.ok) {
            const data = await centralRes.json();
            if (data.intent?.status === 'succeeded') {
              setStatus('success');
              setDetails({
                packName: data.packName || data.intent?.resource_id,
                coins: data.coins || 0
              });
              fetchUser();
              return;
            }
          } else if (centralRes.status !== 404) {
            const errData = await centralRes.json().catch(() => ({}));
            throw new Error(errData.error || 'Verification failed');
          }
        }

        const res = await api.get(`/payment/verify?reference=${encodeURIComponent(reference)}`);
        setStatus('success');
        setDetails({
          packName: res.data.packName,
          coins: res.data.coins
        });
        // Refresh user to update coin balance
        fetchUser();
      } catch (err: any) {
        console.error('Verification failed:', err);
        setStatus('error');
        setDetails({ error: err.response?.data?.error || err.message || 'Verification failed' });
      }
    };

    verify();
  }, [reference, fetchUser]);

  return (
    <MotionRise className="max-w-xl w-full mx-auto p-8 rounded-[40px] bg-white border border-slate-200 shadow-xl text-center">
      {status === 'loading' && (
        <div className="py-12 space-y-6">
          <div className="relative">
             <div className="w-20 h-20 border-4 border-slate-100 border-t-blue rounded-full animate-spin mx-auto" />
             <ShieldCheck className="w-10 h-10 text-blue absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <div>
            <h2 className="text-2xl font-display font-black text-slate-900 mb-2">Verifying Payment</h2>
            <p className="text-gray-500 text-sm italic">Please wait while we secure your transaction...</p>
          </div>
        </div>
      )}

      {status === 'success' && (
        <div className="py-12 space-y-8 animate-in fade-in zoom-in duration-500">
          <div className="w-24 h-24 bg-green/20 rounded-full flex items-center justify-center mx-auto ring-8 ring-green/5">
            <CheckCircle2 className="w-12 h-12 text-green" />
          </div>
          
          <div>
            <h2 className="text-3xl font-display font-black text-slate-900 mb-2 uppercase">Payment Successful!</h2>
            <p className="text-slate-500">
               {details.coins ? `Added ${details.coins.toLocaleString()} coins for ${details.packName}` : `Successfully activated ${details.packName}`}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber/10 flex items-center justify-center text-amber">
                   <Coins className="w-5 h-5" />
                </div>
                <div className="text-left">
                   <div className="text-[10px] font-bold text-gray-500 uppercase">Received</div>
                   <div className="text-lg font-bold text-slate-900">{details.coins?.toLocaleString()} Coins</div>
                </div>
             </div>
             <CheckCircle2 className="w-5 h-5 text-green" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Button 
              onClick={() => router.push('/dashboard')}
              className="py-6 rounded-2xl bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 font-bold"
            >
              Dashboard
            </Button>
            <Button 
              onClick={() => router.push('/shop')}
              className="py-6 rounded-2xl bg-[#146ef5] text-white hover:bg-blue-600 shadow-lg shadow-blue-500/20 font-bold flex items-center justify-center gap-2"
            >
              Shop More
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="py-12 space-y-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="w-24 h-24 bg-red-500/20 rounded-full flex items-center justify-center mx-auto ring-8 ring-red-500/5">
            <XCircle className="w-12 h-12 text-red-500" />
          </div>
          
          <div>
            <h2 className="text-3xl font-display font-black text-slate-900 mb-2 uppercase">Verification Failed</h2>
            <p className="text-red-500 font-bold">{details.error}</p>
            <p className="text-gray-500 text-sm mt-4 italic">
              If you were already debited, please contact support at <span className="text-slate-900 font-bold">hello@resultspro.ng</span> with your reference: <span className="text-slate-900 font-mono bg-slate-100 px-2 py-1 rounded">{reference}</span>
            </p>
          </div>

          <div className="pt-4">
            <Button 
               onClick={() => router.push('/shop')}
               className="w-full py-6 rounded-2xl bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 font-bold"
            >
              Return to Shop
            </Button>
          </div>
        </div>
      )}
    </MotionRise>
  );
}

export default function VerifyPaymentPage() {
  return (
    <main className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <div className="flex-1 flex items-center justify-center p-6">
        <Suspense fallback={
          <div className="max-w-xl w-full mx-auto p-8 rounded-[40px] bg-white border border-slate-200 shadow-xl text-center">
             <Loader2 className="w-12 h-12 text-blue animate-spin mx-auto" />
          </div>
        }>
          <VerifyContent />
        </Suspense>
      </div>
    </main>
  );
}
