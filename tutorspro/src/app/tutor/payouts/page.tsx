"use client";

import React, { useState } from "react";
import api from "@/lib/api";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { toast } from "react-hot-toast";
import { BanknotesIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";

interface PayoutHistoryItem {
  id: string;
  amount: number;
  bank_name: string;
  account_number: string;
  status: string;
  created_at: string;
}

export default function TutorPayouts() {
  const [amount, setAmount] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [payouts, setPayouts] = useState<PayoutHistoryItem[]>([]);

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount < 1000) {
      toast.error("Minimum payout amount is ₦1,000");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post("/tutor/payouts", {
        amount: numericAmount,
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
      });
      if (res.data?.payout) {
        setPayouts((prev) => [res.data.payout, ...prev]);
      }
      toast.success("Payout request submitted!");
      setAmount("");
    } catch {
      toast.error("Unable to submit payout request. Please sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Tutor Payouts</h1>
        <p className="text-sm text-gray-500 mt-1">
          Withdraw cleared tutoring earnings directly to your Nigerian bank account.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <form
          onSubmit={handleRequestPayout}
          className="lg:col-span-4 bg-white rounded-[1.5rem] p-6 md:p-8 border border-gray-100 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-gray-900">Request Bank Payout</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                Amount (₦)
              </label>
              <input
                type="number"
                min={1000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 25000"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                Bank Name
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. GTBank"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                Account Number
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="10-digit NUBAN"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                Account Name
              </label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Account holder full name"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <BanknotesIcon className="w-4 h-4" />
            {submitting ? "Submitting..." : "Submit Payout Request"}
          </button>

          {payouts.length > 0 && (
            <div className="pt-4 border-t border-gray-100 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Recent Requests</h3>
              {payouts.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 text-xs">
                  <span>
                    {p.bank_name} ({p.account_number})
                  </span>
                  <span className="font-bold text-gray-900">₦{p.amount.toLocaleString()} · {p.status}</span>
                </div>
              ))}
            </div>
          )}
        </form>

        <div className="lg:col-span-3 space-y-6">
          <div className="p-6 md:p-8 rounded-[1.5rem] bg-[#0B1021] text-white shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
              <ShieldCheckIcon className="w-5 h-5 text-emerald-400" />
            </div>
            <h3 className="text-lg font-bold">Fast Bank Settlement</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Payouts are processed within 24–48 business hours once sessions are marked completed and verified.
            </p>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}
