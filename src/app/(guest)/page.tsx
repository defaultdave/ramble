import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HomeSkeleton } from '@/components/HomeStates';
import { HomeContent } from './HomeContent';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
