import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tagsForChanges, type CacheChange } from '@/lib/cacheTags';
import { getSitemap } from './sitemap';
import { makeDriverError } from '../../tests/support/driverError';

// Behaviours under test, one per decision, branch or risk:
// - the experiences sitemap reads the live listings and the guides sitemap the guide-only ones, with no lastmod
// - a listing read is cached with the catalog profile and tag, which a listing change publishes
// - the pages sitemap reads its collections with the editorial profile, tagged home and gift guide, which a Pick or gift guide change publishes
// - a stored update time becomes that page's lastmod, and a page with no stored time has none
// - the gift guide is listed only while gifts are on
// - an unknown sitemap id is refused before anything is read
// - a failed read errors the sitemap, never a shorter or empty one
// - a failed cached read throws only the kind of the failure, never the query or its values

const cache = vi.hoisted(() => ({ life: vi.fn(), tag: vi.fn() }));
vi.mock('next/cache', () => ({
  cacheLife: cache.life,
  cacheTag: cache.tag,
}));

const reads = vi.hoisted(() => ({
  listings: vi.fn(),
  collections: vi.fn(),
  options: vi.fn(),
  landing: vi.fn(),
  settings: vi.fn(),
}));
vi.mock('@/server/db/catalog', () => ({ listSitemapListings: reads.listings }));
vi.mock('@/server/db/editorial', () => ({
  listSitemapCollections: reads.collections,
}));
vi.mock('@/server/filterOptions', () => ({ getFilterOptions: reads.options }));
vi.mock('@/server/landing', () => ({ getLandingData: reads.landing }));
vi.mock('@/server/siteSettings', () => ({
  getCachedGuestSettings: reads.settings,
}));
vi.mock('@/server/env', () => ({ env: { APP_URL: 'https://ramble.test' } }));

const listing = { id: '018f0000-0000-7000-8000-000000000001', slug: 'pasta' };
const saved = {
  category: new Date('2026-01-02T03:04:05Z'),
  neighborhood: new Date('2026-02-03T04:05:06Z'),
  pick: new Date('2026-03-04T05:06:07Z'),
  giftGuide: new Date('2026-04-05T06:07:08Z'),
};
const driverError = makeDriverError('secret-slug');

const at = (path: string) => `https://ramble.test${path}`;

beforeEach(() => {
  vi.clearAllMocks();
  reads.listings.mockResolvedValue([listing]);
  reads.collections.mockResolvedValue([
    { kind: 'pick', slug: 'rainy-day', updatedAt: saved.pick },
    { kind: 'gift_guide', slug: 'gifts', updatedAt: saved.giftGuide },
  ]);
  reads.options.mockResolvedValue({
    categories: [{ slug: 'cooking' }, { slug: 'art' }],
    neighborhoods: [{ slug: 'dumbo' }, { slug: 'soho' }],
  });
  // `cooking` and `dumbo` have published copy, `art` has none, and `soho` is gone by the time it is read.
  reads.landing.mockImplementation((kind: string, slug: string) => {
    if (slug === 'cooking') {
      return Promise.resolve({ copy: { updatedAt: saved.category } });
    }
    if (slug === 'dumbo') {
      return Promise.resolve({ copy: { updatedAt: saved.neighborhood } });
    }
    return Promise.resolve(slug === 'art' ? { copy: null } : null);
  });
  reads.settings.mockResolvedValue({ giftsEnabled: true });
});

describe('the listing sitemaps', () => {
  it.each([
    ['experiences', 'live', '/experiences/'],
    ['guides', 'guide_only', '/guide/'],
  ])('reads the %s sitemap from the %s listings', async (id, status, path) => {
    const entries = await getSitemap(id);

    expect(reads.listings).toHaveBeenCalledExactlyOnceWith(status);
    expect(entries).toEqual([
      { url: at(`${path}${listing.slug}-${listing.id}`) },
    ]);
    expect(cache.life.mock.calls.flat()).toEqual(['catalog']);
    expect(cache.tag.mock.calls.flat()).toEqual(['catalog']);
  });
});

describe('the pages sitemap', () => {
  it('maps each stored update time to lastmod and gives none where there is no stored time', async () => {
    await expect(getSitemap('pages')).resolves.toEqual([
      { url: at('/') },
      { url: at('/new-york/browse') },
      {
        url: at('/new-york/things-to-do/cooking'),
        lastModified: saved.category,
      },
      { url: at('/new-york/things-to-do/art') },
      {
        url: at('/new-york/neighborhoods/dumbo'),
        lastModified: saved.neighborhood,
      },
      { url: at('/new-york/neighborhoods/soho') },
      { url: at('/picks/rainy-day'), lastModified: saved.pick },
      { url: at('/gifts'), lastModified: saved.giftGuide },
    ]);
  });

  it('leaves out the gift guide, and nothing else, while gifts are off', async () => {
    reads.settings.mockResolvedValue({ giftsEnabled: false });

    const urls = (await getSitemap('pages')).map((entry) => entry.url);

    expect(urls).not.toContain(at('/gifts'));
    expect(urls).toContain(at('/picks/rainy-day'));
    expect(urls).toHaveLength(7);
  });

  it('reads the collections with the editorial profile and the home and gift guide tags', async () => {
    await getSitemap('pages');

    expect(cache.life.mock.calls.flat()).toEqual(['editorial']);
    expect(cache.tag.mock.calls.flat().sort()).toEqual(['gift-guide', 'home']);
  });
});

describe('the cache entries', () => {
  it.each<[string, CacheChange]>([
    ['pages', { kind: 'pick', slug: 'rainy-day' }],
    ['pages', { kind: 'giftGuide' }],
    [
      'experiences',
      {
        kind: 'listing',
        id: listing.id,
        categorySlugs: ['cooking'],
        neighborhoodSlug: 'dumbo',
      },
    ],
  ])('of the %s sitemap are reached by a %j change', async (id, change) => {
    await getSitemap(id);

    const carried = cache.tag.mock.calls.flat() as string[];
    expect(tagsForChanges([change]).some((tag) => carried.includes(tag))).toBe(
      true,
    );
  });
});

describe('a sitemap that cannot be read whole', () => {
  it('refuses an unknown id before reading anything', async () => {
    await expect(getSitemap('hosts')).rejects.toThrow();

    for (const read of Object.values(reads)) {
      expect(read).not.toHaveBeenCalled();
    }
  });

  it.each([
    ['experiences', 'listings'],
    ['guides', 'listings'],
    ['pages', 'collections'],
    ['pages', 'options'],
    ['pages', 'landing'],
    ['pages', 'settings'],
  ] as const)(
    'errors the %s sitemap when the %s read fails',
    async (id, read) => {
      reads[read].mockRejectedValue(new Error('down'));

      await expect(getSitemap(id)).rejects.toThrow();
    },
  );

  it.each([
    ['experiences', 'listings', 'Sitemap listings read failed: Error'],
    ['pages', 'collections', 'Sitemap collections read failed: Error'],
  ] as const)(
    'throws only the kind of a failure from the %s sitemap %s read',
    async (id, read, message) => {
      reads[read].mockRejectedValue(driverError);

      const failure = await getSitemap(id).catch((error: unknown) => error);

      expect(failure).toMatchObject({ message });
      expect(JSON.stringify(failure)).not.toContain('secret-slug');
    },
  );
});
