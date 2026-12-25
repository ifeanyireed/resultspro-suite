'use client';

import Home from '../page';
import { MotionRise } from "@/components/ScrollRiseProvider";
import { VoiceAdmissionsWidget } from "@/components/VoiceAdmissionsWidget";

export default function TenantPage() {
  return (
    <MotionRise>
      <Home />
      <VoiceAdmissionsWidget />
    </MotionRise>
  );
}
