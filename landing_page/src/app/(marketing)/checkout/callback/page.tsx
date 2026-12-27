'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { verifyCheckoutSession, type VerifiedCheckoutIntent } from '@/lib/centralCheckout';

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function CheckoutCallbackInner() {
  const searchParams = useSearchParams();
  const reference = searchParams.get('reference') || searchParams.get('trxref') || '';
  const returnTo = searchParams.get('return_to') || '/';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intent, setIntent] = useState<VerifiedCheckoutIntent | null>(null);

  useEffect(() => {
    if (!reference) {
      setError('Missing payment reference.');
      setLoading(false);
      return;
    }
    let active = true;
    verifyCheckoutSession(reference)
      .then((res) => {
        if (!active) return;
        if (!res.success || !res.intent) {
          setError(res.error || 'Unable to verify payment.');
        } else {
          setIntent(res.intent);
        }
      })
      .catch(() => {
        if (active) setError('Network error verifying payment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reference]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg border border-slate-200 p-8 space-y-6">
        {loading ? (
          <div className="text-center space-y-2 py-8">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <h1 className="text-lg font-bold text-slate-900">Verifying your payment...</h1>
            <p className="text-sm text-slate-500">Confirming settlement with ResultsPRO Central Checkout.</p>
          </div>
        ) : error ? (
          <div className="text-center space-y-4">
            <div className="inline-flex px-3 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold uppercase">
              Verification Issue
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Payment Not Confirmed</h1>
            <p className="text-sm text-slate-600">{error}</p>
            <Link
              href={returnTo}
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Return to App
            </Link>
          </div>
        ) : intent ? (
          <>
            <div className="text-center space-y-2">
              <span
                className={`inline-flex px-3 py-1 rounded-full text-xs font-bold uppercase ${
                  intent.status === 'succeeded'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {intent.status === 'succeeded' ? 'Payment Confirmed' : intent.status}
              </span>
              <h1 className="text-2xl font-bold text-slate-900">
                {intent.status === 'succeeded' ? 'Receipt & Settlement' : 'Payment Status'}
              </h1>
              <p className="text-xs font-mono text-slate-500">Reference: {intent.reference}</p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Module / Item</span>
                <span className="font-semibold text-slate-900 uppercase">
                  {intent.app_module} · {intent.resource_id}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Base Amount</span>
                <span>{formatNaira(intent.base_amount_kobo)}</span>
              </div>
              {intent.discount_kobo > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatNaira(intent.discount_kobo)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>VAT (7.5%)</span>
                <span>{formatNaira(intent.vat_kobo)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Gateway Fee</span>
                <span>{formatNaira(intent.gateway_fee_kobo)}</span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-slate-900 text-base">
                <span>Total Paid</span>
                <span>{formatNaira(intent.total_amount_kobo)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 pt-1">
                <span>Fulfillment</span>
                <span className="uppercase font-semibold">{intent.fulfillment_status}</span>
              </div>
            </div>

            <div className="flex justify-center">
              <Link
                href={returnTo}
                className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                Continue to Workspace
              </Link>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function CheckoutCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Loading receipt...
        </div>
      }
    >
      <CheckoutCallbackInner />
    </Suspense>
  );
}
