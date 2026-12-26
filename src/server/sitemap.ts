import 'server-only';
import type { MetadataRoute } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { tags } from '@/lib/cacheTags';
import type { LandingKind } from '@/lib/pages/landing';
import { experiencePath, guidePath } from '@/lib/routes';
import {
  SitemapIdSchema,
  listingSitemap,
  pagesSitemap,
  type SitemapCollection,
  type SitemapListing,
  type SitemapTerm,
} from '@/lib/seo';
import { readOrRefuse } from '@/server/cache/readOrRefuse';
import { listSitemapListings } from '@/server/db/catalog';
import { listSitemapCollections } from '@/server/db/editorial';
import { env } from '@/server/env';
import { getFilterOptions } from '@/server/filterOptions';
import { getLandingData } from '@/server/landing';
import { getCachedGuestSettings } from '@/server/siteSettings';

/** A Pick or gift guide change publishes `tags.home`, the one tag that reaches a Pick not listed yet. */
async function readListedCollections(): Promise<SitemapCollection[]> {
  'use cache';
  cacheLife('editorial');
  cacheTag(tags.home, tags.giftGuide);
  return readOrRefuse('Sitemap collections', () => listSitemapCollections());
}

/** Publishing or taking down a listing publishes `tags.catalog`. */
async function readListings(
  status: 'live' | 'guide_only',
): Promise<SitemapListing[]> {
  'use cache';
  cacheLife('catalog');
  cacheTag(tags.catalog);
  return readOrRefuse('Sitemap listings', () => listSitemapListings(status));
}

/**
 * Each page's copy comes from the landing page's own cached read, so one entry holds one category or
 * neighborhood tag: a single entry holding all of them would pass Next.js's limit of 128 tags.
 */
function readTerms(
  kind: LandingKind,
  terms: readonly { slug: string }[],
): Promise<SitemapTerm[]> {
  return Promise.all(
    terms.map(async ({ slug }) => {
      const data = await getLandingData(kind, slug);
      return { slug, updatedAt: data?.copy?.updatedAt };
    }),
  );
}

async function readPagesSitemap(): Promise<MetadataRoute.Sitemap> {
  const [options, collections, { giftsEnabled }] = await Promise.all([
    getFilterOptions(),
    readListedCollections(),
    getCachedGuestSettings(),
  ]);
  const [categories, neighborhoods] = await Promise.all([
    readTerms('category', options.categories),
    readTerms('neighborhood', options.neighborhoods),
  ]);
  return pagesSitemap(env.APP_URL, {
    categories,
    neighborhoods,
    collections,
    giftsEnabled,
  });
}

/** One sitemap. A failed read throws, so the answer is an error and never a shorter sitemap. */
export async function getSitemap(id: string): Promise<MetadataRoute.Sitemap> {
  switch (SitemapIdSchema.parse(id)) {
    case 'pages':
      return readPagesSitemap();
    case 'experiences':
      return listingSitemap(
        env.APP_URL,
        experiencePath,
        await readListings('live'),
      );
    case 'guides':
      return listingSitemap(
        env.APP_URL,
        guidePath,
        await readListings('guide_only'),
      );
  }
}
