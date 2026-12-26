import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { isSlug } from '@/lib/catalog';
import type { PageCopy } from '@/lib/editorial';
import {
  landingTag,
  landingTarget,
  type LandingKind,
} from '@/lib/pages/landing';
import { readOrRefuse } from '@/server/cache/readOrRefuse';
import { getPublishedPageCopy } from '@/server/db/editorial';
import { getFilterOptions } from '@/server/filterOptions';

export type LandingData = {
  name: string;
  /** Null until an editor has published copy for the page; the page then shows a plain heading over the results. */
  copy: PageCopy | null;
};

/**
 * What a category or neighborhood page shows apart from its experiences, or null when the address is
 * not a slug or the catalog has no category or neighborhood by it. A malformed address is refused
 * before the cache is asked, so a prerender of it needs nothing at request time.
 *
 * A miss is answered here, from the cached names, and never reaches the cached read: a made-up
 * address adds no data-cache entry, and the page's not-found needs no `uncached` read, which a
 * prerender outside Suspense cannot hold (it answered 500).
 */
export async function getLandingData(
  kind: LandingKind,
  slug: string,
): Promise<LandingData | null> {
  if (!isSlug(slug)) return null;
  if (!landingTarget(kind, slug, await getFilterOptions())) return null;
  return readLandingData(kind, slug);
}

/**
 * Editing the copy reaches this entry through the category or neighborhood tag. A category or
 * neighborhood change (the `taxonomy` change) reaches it through `tags.taxonomy`, which
 * `getFilterOptions` hands to it, so a rename evicts it. The null is for a name that went away
 * after the caller's check; it may be kept, because the change that brings the name back evicts it.
 */
async function readLandingData(
  kind: LandingKind,
  slug: string,
): Promise<LandingData | null> {
  'use cache';
  cacheLife('editorial');
  const target = landingTarget(kind, slug, await getFilterOptions());
  if (!target) return null;
  cacheTag(landingTag(kind, slug));
  const copy = await readOrRefuse('Landing page copy', () =>
    getPublishedPageCopy(kind, slug),
  );
  return { name: target.name, copy };
}
