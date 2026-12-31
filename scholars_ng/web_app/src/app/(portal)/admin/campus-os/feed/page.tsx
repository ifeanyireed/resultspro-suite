'use client';

import React from 'react';
import { CampusSocialFeed } from '@/components/CampusFeed/CampusSocialFeed';

export default function AdminCampusFeedPage() {
  return <CampusSocialFeed roleOverride="admin" />;
}
