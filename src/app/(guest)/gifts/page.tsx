import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { BrowseSkeleton } from '@/components/BrowseSkeleton';
import { giftGuideFallbackTitle } from '@/lib/pages/picks';
import { giftGuidePath } from '@/lib/routes';
import { pageMetadata } from '@/lib/seo';
import { getCollectionPage } from '@/server/collections';
import { rethrowOrLog } from '@/server/monitoring/rethrowOrLog';
import { getCachedGuestSettings } from '@/server/siteSettings';
import { GiftGuideContent } from './GiftGuideContent';

/**
 * The title is fixed. The canonical address is named only when the page will show the guide, which
 * depends on a per-request switch, so the head is read per request and a build asks no database.
 */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  let canonicalPath = null;
  try {
    const { giftsEnabled } = await getCachedGuestSettings();
    if (giftsEnabled && (await getCollectionPage('gift_guide', null))) {
      canonicalPath = giftGuidePath;
    }
  } catch (error) {
    rethrowOrLog('The gift guide head could not be read', error);
  }
  return pageMetadata({ title: giftGuideFallbackTitle }, canonicalPath);
}

export default function GiftGuidePage() {
  return (
    <Suspense fallback={<BrowseSkeleton filters={false} />}>
      <GiftGuideContent />
    </Suspense>
  );
}
