'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { MotionRise, MotionStagger } from '@/components/ScrollRiseProvider';
import { LayoutDashboard, KeyRound, Building2, Users, DollarSign, FileText, Mail, Headset } from 'lucide-react';

import OverviewTab from './tabs/OverviewTab';
import ScratchCardsTab from './tabs/ScratchCardsTab';

export default function ResultProCommandCenter() {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'scratch-cards', label: 'Scratch Cards', icon: KeyRound },
    { id: 'schools', label: 'Schools', icon: Building2 },
    { id: 'agents', label: 'Agents', icon: Users },
    { id: 'subscriptions', label: 'Subscriptions', icon: DollarSign },
    { id: 'blog', label: 'Blog CMS', icon: FileText },
    { id: 'emails', label: 'Email Control', icon: Mail },
    { id: 'support', label: 'Support', icon: Headset },
  ];

  return (
    <MotionStagger className="w-full">
      <MotionRise>
        <Header
          title="ResultPRO Command Center"
          subtitle="Master administration panel for the ResultsPRO ecosystem"
        />
      </MotionRise>

      <MotionRise delay={0.05} className="px-1 sm:px-4 md:px-8 pt-2 sm:pt-4">
        <div className="flex space-x-2 border-b border-slate-200 overflow-x-auto pb-px scrollbar-hide">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-3 sm:px-4 py-2 sm:py-3 border-b-2 font-medium text-xs transition-colors whitespace-nowrap ${
                  isActive 
                    ? 'border-blue-600 text-blue-600 font-bold' 
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className="w-4 h-4 stroke-2" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </MotionRise>

      <MotionRise delay={0.1} className="px-1 sm:px-4 md:p-8 py-4 sm:py-6 w-full">
        {activeTab === 'overview' && <OverviewTab />}
        {activeTab === 'scratch-cards' && <ScratchCardsTab />}
        {activeTab === 'subscriptions' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Centralized 6-Plan Catalog & Quotas</h3>
              <p className="text-xs text-slate-500 mt-1">
                Manage FREE, FAMILY PLUS, SCHOOL PRO, ENTERPRISE, ACADEMY PLUS, and ACADEMY PRO plans from the central command center.
              </p>
            </div>
            <Link
              href="/subscriptions"
              className="inline-flex items-center justify-center bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              Open Subscriptions & Plans
            </Link>
          </div>
        )}
      </MotionRise>
    </MotionStagger>
  );
}
