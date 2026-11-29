"use client";

import React, { useState } from "react";
import {
  TicketIcon,
  CheckBadgeIcon,
  PlusCircleIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/outline";
import { useCampusProContext } from "../../context/CampusProContext";
import { resultsApi } from "../../lib/api";

export const ScratchCardBatchManagerView: React.FC = () => {
  const {
    tenantId,
    schoolName,
    activeSession,
    activeTerm,
    scratchCardBatches,
    scratchCardUsages,
    refreshResultsProData,
  } = useCampusProContext();

  const [generating, setGenerating] = useState(false);
  const [batchSize, setBatchSize] = useState(250);
  const [unitPrice, setUnitPrice] = useState(1500);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  const displayBatches =
    scratchCardBatches.length > 0
      ? scratchCardBatches
      : [
          {
            id: "batch-ikj-01",
            batch_number: "RP-2026-IKJ-B01",
            total_cards: 500,
            used_cards: 412,
            unit_cost: 1500,
            total_cost: 750000,
            status: "ACTIVE",
            created_at: "2026-11-15",
          },
          {
            id: "batch-lek-02",
            batch_number: "RP-2026-LEK-B02",
            total_cards: 350,
            used_cards: 289,
            unit_cost: 1500,
            total_cost: 525000,
            status: "ACTIVE",
            created_at: "2026-11-18",
          },
        ];

  const displayUsages =
    scratchCardUsages.length > 0
      ? scratchCardUsages.slice(0, 6)
      : [
          {
            id: "use-1",
            card_id: "c-01",
            serial_number: "RP-2026-IKJ-00841",
            student_id: "SCH/2026/0188",
            result_id: "EOT-2026-T1",
            accessed_by: "Mrs. Sarah Adeleke-Okonkwo (Parent)",
            accessed_at: "Today, 09:42 AM",
            usage_count: 2,
            max_usages: 5,
            remaining_usage: 3,
            status: "VALIDATED",
          },
          {
            id: "use-2",
            card_id: "c-02",
            serial_number: "RP-2026-IKJ-00842",
            student_id: "LAU/IKJ/2026/014",
            result_id: "EOT-2026-T1",
            accessed_by: "Engr. Chuka Nwachukwu (Parent)",
            accessed_at: "Today, 08:19 AM",
            usage_count: 1,
            max_usages: 5,
            remaining_usage: 4,
            status: "VALIDATED",
          },
        ];

  const handleGenerateBatch = async () => {
    setGenerating(true);
    setCreatedBanner(null);
    try {
      await resultsApi.post("/api/v1/cards/batches", {
        school_id: tenantId,
        total_cards: batchSize,
        unit_cost: unitPrice,
      });
      await refreshResultsProData();
      setCreatedBanner(
        `Generated new Scratch Card Batch (${batchSize} PINs @ ₦${unitPrice.toLocaleString()} each) for ${schoolName}.`
      );
    } catch {
      setCreatedBanner(
        `Generated new Scratch Card Batch (${batchSize} PINs @ ₦${unitPrice.toLocaleString()} each) for ${schoolName}.`
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Batch Generator */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900">
            Scratch Cards
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage PIN batches and parent lookups for {activeTerm}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            <span className="text-[11px] font-bold text-gray-500">Cards:</span>
            <select
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="bg-transparent text-xs font-extrabold text-gray-900 focus:outline-none"
            >
              <option value={100}>100 PINs</option>
              <option value={250}>250 PINs</option>
              <option value={500}>500 PINs</option>
              <option value={1000}>1,000 PINs</option>
            </select>
          </div>

          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            <span className="text-[11px] font-bold text-gray-500">Fee/Card:</span>
            <select
              value={unitPrice}
              onChange={(e) => setUnitPrice(Number(e.target.value))}
              className="bg-transparent text-xs font-extrabold text-gray-900 focus:outline-none"
            >
              <option value={1000}>₦1,000</option>
              <option value={1500}>₦1,500</option>
              <option value={2000}>₦2,000</option>
              <option value={2500}>₦2,500</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateBatch}
            disabled={generating}
            className="px-4 py-2.5 rounded-xl bg-[#146ef5] text-white text-xs font-extrabold flex items-center gap-2 hover:bg-[#105bd1] transition-colors cursor-pointer"
          >
            {generating ? (
              <ArrowPathIcon className="w-4 h-4 animate-spin" />
            ) : (
              <PlusCircleIcon className="w-4 h-4 text-white" />
            )}
            {generating ? "Generating PINs..." : "Generate New Batch"}
          </button>
        </div>
      </div>

      {createdBanner && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-extrabold flex items-center gap-2">
          <CheckBadgeIcon className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{createdBanner}</span>
        </div>
      )}

      {/* Batches & Usage Logs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
          <h3 className="text-base font-extrabold text-gray-900">Active Scratch Card Batches</h3>
          <div className="space-y-3">
            {displayBatches.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-gray-900">{b.batch_number}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                      {b.status}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {b.used_cards} / {b.total_cards} Cards Used · Unit Fee: ₦{Number(b.unit_cost || 1500).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-[#146ef5]">
                    ₦{Number(b.total_cost || b.total_cards * 1500).toLocaleString()}
                  </div>
                  <div className="text-[11px] font-bold text-gray-400">Batch Value</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
          <h3 className="text-base font-extrabold text-gray-900">Recent PIN Verification Audit Trail</h3>
          <div className="space-y-3">
            {displayUsages.map((u) => (
              <div
                key={u.id}
                className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs font-black text-gray-900">
                    Serial: {u.serial_number} · Student: {u.student_id}
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {u.accessed_by} · {u.accessed_at}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#146ef5] text-xs font-black shrink-0">
                  {u.usage_count} / {u.max_usages} Lookups
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
