'use client';

import React, { Suspense } from 'react';
import SharedLoginPage from '@/components/auth/SharedLoginPage';
import { MotionRise } from '@/components/ScrollRiseProvider';
import { USERS_API } from '@/lib/api';

export default function LoginPage() {
  return (
    <MotionRise>
      <Suspense fallback={null}>
        <SharedLoginPage 
          appName="Edu Suite"
          appDescription="The Engine Powering Modern Education."
          brandTitle="ResultsPro"
          brandSubtitle="EDU SUITE"
          loginEndpoint={`${USERS_API}/api/v1/auth/login`}
          redirectPath="/account" 
        />
      </Suspense>
    </MotionRise>
  );
}
