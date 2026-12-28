import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cacheEntryTagCounts,
  cacheTagBudget,
} from '@/lib/pages/cacheTagBudget';
import { idWithLetters } from '../../tests/support/fixtures/experience';
import { cacheProfiles } from '@/lib/cacheProfiles';
import { getExperiencePage } from './experiencePage';
import { id } from '../../tests/support/ids';
import { makeDriverError } from '../../tests/support/driverError';

// Behaviours under test, one per decision, branch or risk:
// - the page read of a visible experience uses the catalog profile and tags the experience only; the category and neighborhood names arrive with their own tag through getFilterOptions
// - an ID that is no guid gives null before the cached read: nothing is named, tagged or read; the tag and the read take the lower-case ID
// - an experience that is not visible to guests gives null, and nothing else is read for it
// - a visible one comes back with its photos and its place, from the lists of categories and neighborhoods
// - its reviews come back as the rating over every visible review and the newest rows, and no rating at all for an experience with none
// - a miss is kept under its experience tag, so an invalidation reaches it, for less time than a hit and long enough for a prerender to hold
// - a failed read throws only the kind of the failure, never the query or its values

const cache = vi.hoisted(() => ({ life: vi.fn(), tag: vi.fn() }));
vi.mock('next/cache', () => ({
  cacheLife: cache.life,
  cacheTag: cache.tag,
}));

const db = vi.hoisted(() => ({
  experience: vi.fn(),
  photos: vi.fn(),
  categories: vi.fn(),
  neighborhoods: vi.fn(),
  ratings: vi.fn(),
  reviewRows: vi.fn(),
}));
vi.mock('@/server/db/catalog', () => ({
  getGuestExperience: db.experience,
  listCategories: db.categories,
  listNeighborhoods: db.neighborhoods,
}));
vi.mock('@/server/db/photos', () => ({ listGuestPhotos: db.photos }));
vi.mock('@/server/db/reviewsRead', () => ({
  readRatings: db.ratings,
  listReviewRows: db.reviewRows,
}));

const driverError = makeDriverError('secret-id');

beforeEach(() => {
  vi.clearAllMocks();
  db.experience.mockResolvedValue({
    id: id(1),
    categoryId: id(3),
    neighborhoodId: id(4),
  });
  db.photos.mockResolvedValue([{ id: id(100) }]);
  db.ratings.mockResolvedValue([]);
  db.reviewRows.mockResolvedValue([]);
  db.categories.mockResolvedValue([
    { id: id(3), slug: 'outdoors', name: 'Outdoors' },
  ]);
  db.neighborhoods.mockResolvedValue([
    { id: id(4), slug: 'tribeca', name: 'Tribeca' },
  ]);
});

describe('getExperiencePage', () => {
  it('uses the catalog profile, tags the experience and the names, and not the catalog', async () => {
    await getExperiencePage(id(1));

    // The other call is the names' own entry, read through getFilterOptions.
    expect(cache.life).toHaveBeenCalledWith('catalog');
    expect(cache.life).not.toHaveBeenCalledWith('settings');
    expect(cache.tag.mock.calls.flat().toSorted()).toEqual(
      [`experience:${id(1)}`, 'taxonomy'].toSorted(),
    );
  });

  it('carries as many tags as the budget counts for it', async () => {
    await getExperiencePage(id(1));

    expect(cache.tag.mock.calls.flat()).toHaveLength(
      cacheEntryTagCounts.experiencePage,
    );
    expect(cacheEntryTagCounts.experiencePage).toBeLessThanOrEqual(
      cacheTagBudget,
    );
  });

  it.each(['', 'not-a-uuid', `${id(1)}-extra`, 'x'.repeat(100_000)])(
    'gives null for the ID %j, and tags and reads nothing',
    async (bad) => {
      expect(await getExperiencePage(bad)).toBeNull();
      expect(cache.life).not.toHaveBeenCalled();
      expect(cache.tag).not.toHaveBeenCalled();
      expect(db.experience).not.toHaveBeenCalled();
    },
  );

  it('tags and reads by the lower-case ID', async () => {
    await getExperiencePage(idWithLetters.toUpperCase());

    expect(db.experience).toHaveBeenCalledExactlyOnceWith(idWithLetters);
    expect(cache.tag).toHaveBeenCalledWith(`experience:${idWithLetters}`);
  });

  it('comes back with the experience, its photos, and its place', async () => {
    const data = await getExperiencePage(id(1));

    expect(db.experience).toHaveBeenCalledExactlyOnceWith(id(1));
    expect(db.photos).toHaveBeenCalledExactlyOnceWith(id(1));
    expect(data).toEqual({
      experience: { id: id(1), categoryId: id(3), neighborhoodId: id(4) },
      photos: [{ id: id(100) }],
      place: {
        category: { slug: 'outdoors', name: 'Outdoors' },
        neighborhood: { slug: 'tribeca', name: 'Tribeca' },
      },
      reviews: { rating: null, rows: [] },
    });
  });

  it('carries the rating of the visible reviews and the newest rows', async () => {
    const rows = [{ id: id(300) }];
    db.ratings.mockResolvedValue([
      { experienceId: id(1), average: 4.6, count: 12 },
    ]);
    db.reviewRows.mockResolvedValue(rows);

    const data = await getExperiencePage(id(1));

    expect(db.ratings).toHaveBeenCalledExactlyOnceWith([id(1)]);
    expect(db.reviewRows).toHaveBeenCalledExactlyOnceWith(id(1));
    expect(data?.reviews).toEqual({
      rating: { average: 4.6, count: 12 },
      rows,
    });
  });

  it('keeps a miss under its tag, for less than a hit and long enough to prerender', async () => {
    db.experience.mockResolvedValue(null);

    await getExperiencePage(id(1));

    expect(cache.tag).toHaveBeenCalledExactlyOnceWith(`experience:${id(1)}`);
    expect(cache.life).toHaveBeenCalledExactlyOnceWith('settings');
    expect(cacheProfiles.settings.expire).toBeGreaterThanOrEqual(300);
    expect(cacheProfiles.settings.revalidate).toBeLessThan(
      cacheProfiles.catalog.revalidate,
    );
  });

  it('gives null for an experience guests cannot see, and reads nothing more', async () => {
    db.experience.mockResolvedValue(null);

    expect(await getExperiencePage(id(1))).toBeNull();
    expect(db.photos).not.toHaveBeenCalled();
    expect(db.categories).not.toHaveBeenCalled();
    expect(db.neighborhoods).not.toHaveBeenCalled();
  });

  it('throws only the kind of a failed read', async () => {
    db.experience.mockRejectedValue(driverError);

    const failure = await getExperiencePage(id(1)).catch(
      (error: unknown) => error,
    );

    expect(failure).toMatchObject({ message: 'Experience read failed: Error' });
    expect(cache.life).not.toHaveBeenCalled();
    expect(JSON.stringify(failure)).not.toContain('secret-id');
  });

  it('throws the kind of a failure in the lists too, and not their cause', async () => {
    db.categories.mockRejectedValue(driverError);

    const failure = await getExperiencePage(id(1)).catch(
      (error: unknown) => error,
    );

    expect(failure).toMatchObject({
      message: 'Experience read failed: CachedReadError',
    });
    expect(JSON.stringify(failure)).not.toContain('secret-id');
  });
});
