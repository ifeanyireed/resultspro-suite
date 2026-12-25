'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import VoiceAIManager from '../VoiceAIManager';

function VoiceAIContent() {
  const searchParams = useSearchParams();
  const subtab = (searchParams.get('subtab') as any) || 'agents';
  const type = searchParams.get('type') || 'ADMISSIONS_FOLLOWUP';
  return <VoiceAIManager initialSubtab={subtab} initialCampaignType={type} />;
}

export default function CampusOSVoiceAIPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading Voice AI...</div>}>
      <VoiceAIContent />
    </Suspense>
  );
}
