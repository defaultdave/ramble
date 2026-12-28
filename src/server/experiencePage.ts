import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { tags } from '@/lib/cacheTags';
import { EntityIdSchema, type GuestExperience } from '@/lib/catalog';
import { placeOf, type Place } from '@/lib/pages/experience';
import type { GuestPhoto } from '@/lib/photos';
import type { Rating } from '@/lib/rating';
import type { ReviewRow } from '@/lib/reviewList';
import { readOrRefuse } from '@/server/cache/readOrRefuse';
import { getGuestExperience } from '@/server/db/catalog';
import { listReviewRows, readRatings } from '@/server/db/reviewsRead';
import { getFilterOptions } from '@/server/filterOptions';
import { listGuestPhotos } from '@/server/db/photos';

export type ExperiencePageData = {
  experience: GuestExperience;
  photos: GuestPhoto[];
  place: Place;
  /** What the visible reviews come to and the newest of them; the page decides whether to show either. */
  reviews: { rating: Rating | null; rows: ReviewRow[] };
};

/**
 * What the experience page reads, or null when no experience with this ID is visible to guests.
 * Publishing, editing, or taking the experience down, and a new review, reach it through `tags.experience(id)`; a
 * category or neighborhood change (the `taxonomy` change) reaches it through `tags.taxonomy`, which `getFilterOptions` hands to it. A miss is kept too,
 * because a prerender cannot hold an uncached read outside Suspense, so each made-up well-formed ID adds a cache entry.
 */
export async function getExperiencePage(
  id: string,
): Promise<ExperiencePageData | null> {
  // Refused outside the cached read, and with safeParse: a ZodError carries the raw value, and Next.js logs what a cached function throws.
  const parsed = EntityIdSchema.safeParse(id);
  return parsed.success ? readExperiencePage(parsed.data.toLowerCase()) : null;
}

async function readExperiencePage(
  id: string,
): Promise<ExperiencePageData | null> {
  'use cache';
  cacheTag(tags.experience(id));
  const page = await readOrRefuse('Experience', async () => {
    const experience = await getGuestExperience(id);
    if (!experience) return null;
    const [photos, { categories, neighborhoods }, [rating], rows] =
      await Promise.all([
        listGuestPhotos(id),
        getFilterOptions(),
        readRatings([experience.id]),
        listReviewRows(experience.id),
      ]);
    return {
      experience,
      photos,
      place: placeOf(experience, categories, neighborhoods),
      reviews: {
        rating: rating
          ? { average: rating.average, count: rating.count }
          : null,
        rows,
      },
    };
  });
  // The seed and the demo reset can make an experience visible without invalidating its tag, so a miss
  // is kept for less than a hit; an `expire` under five minutes would take it out of the prerender.
  if (page === null) cacheLife('settings');
  else cacheLife('catalog');
  return page;
}
