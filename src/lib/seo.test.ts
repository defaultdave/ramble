import { describe, expect, it } from 'vitest';
import { experiencePath, guidePath } from './routes';
import {
  SitemapIdSchema,
  canonicalUrl,
  experienceCanonicalPath,
  guideCanonicalPath,
  isSiteIndexable,
  listingSitemap,
  pageMetadata,
  pagesSitemap,
  robotsFile,
  sitemapUrlLimit,
} from './seo';

// Behaviours under test, one per decision, branch or risk:
// - the site is indexable only with the switch on and outside a preview deployment
// - an address is absolute on the app's origin, without query or fragment
// - a head names a canonical address and a description only when it has them
// - only a live experience has an experience address, and only a guide entry a guide address, both at the current slug
// - a site that is not indexable disallows everything and lists no sitemap
// - an indexable one closes each private path, leaves /gifts and /hosts/ open, and lists the three sitemaps
// - the pages sitemap lists home, browse, every term and collection, with lastmod only from a stored time
// - the gift guide is left out while gifts are off
// - listings carry no lastmod; an overflowing sitemap is refused, not cut

const app = 'https://ramble.example';
const id = '11111111-1111-4111-8111-111111111111';
const saved = new Date('2026-11-02T15:00:00.000Z');

describe('isSiteIndexable', () => {
  it.each([
    ['on', undefined, true],
    ['on', 'production', true],
    ['on', 'development', true],
    ['on', 'preview', false],
    ['off', 'production', false],
    ['off', undefined, false],
  ] as const)(
    'with the switch %s in %s is %s',
    (SITE_INDEXING, VERCEL_ENV, expected) => {
      expect(isSiteIndexable({ SITE_INDEXING, VERCEL_ENV })).toBe(expected);
    },
  );
});

describe('canonicalUrl', () => {
  it.each([
    ['/', `${app}/`],
    ['/gifts', `${app}/gifts`],
    ['/new-york/browse?utm=x#top', `${app}/new-york/browse`],
  ])('makes %s absolute as %s', (path, expected) => {
    expect(canonicalUrl(app, path)).toBe(expected);
  });
});

describe('pageMetadata', () => {
  it.each([
    [
      { title: 'A', description: 'About' },
      '/a',
      { title: 'A', description: 'About', alternates: { canonical: '/a' } },
    ],
    [{ title: 'A', description: null }, null, { title: 'A' }],
    [{ title: 'A' }, '/a', { title: 'A', alternates: { canonical: '/a' } }],
  ])('builds the head from %j at %s', (head, path, expected) => {
    expect(pageMetadata(head, path)).toEqual(expected);
  });
});

describe('the listing canonical path', () => {
  const listing = (status: string) => ({ id, slug: 'current', status });

  it.each([
    ['live', `/experiences/current-${id}`, null],
    ['guide_only', null, `/guide/current-${id}`],
    ['paused', null, null],
    [null, null, null],
  ])('for a %s entry', (status, experience, guide) => {
    const entry = status === null ? null : listing(status);

    expect(experienceCanonicalPath(entry)).toBe(experience);
    expect(guideCanonicalPath(entry)).toBe(guide);
  });
});

/** Matches a rule as crawlers do: a prefix, with `$` marking the end of the address. */
const closedBy = (rules: readonly string[], path: string) =>
  rules.some((rule) =>
    rule.endsWith('$') ? path === rule.slice(0, -1) : path.startsWith(rule),
  );

describe('robotsFile', () => {
  it('disallows everything and lists no sitemap when not indexable', () => {
    expect(robotsFile(false, app)).toEqual({
      rules: { userAgent: '*', disallow: '/' },
    });
  });

  it('allows the site and lists each sitemap when indexable', () => {
    expect(robotsFile(true, app)).toMatchObject({
      rules: { userAgent: '*', allow: '/' },
      sitemap: [
        `${app}/sitemap/pages.xml`,
        `${app}/sitemap/experiences.xml`,
        `${app}/sitemap/guides.xml`,
      ],
    });
  });

  const { rules } = robotsFile(true, app);
  const closed = [rules.disallow].flat();

  it.each([
    '/api/pulse',
    '/checkout/x',
    '/gifts/checkout/x',
    '/gift/x',
    '/manage/x',
    '/orders/x',
    '/review/x/y',
    '/host',
    '/host?tab=1',
    '/host/sessions',
    '/ops',
    '/account',
    '/sign-in',
  ])('closes %s', (path) => {
    expect(closedBy(closed, path)).toBe(true);
  });

  it.each(['/', '/gifts', '/hosts/sam', '/new-york/browse', '/picks/rain'])(
    'leaves %s open',
    (path) => {
      expect(closedBy(closed, path)).toBe(false);
    },
  );
});

describe('pagesSitemap', () => {
  const source = {
    categories: [{ slug: 'cooking', updatedAt: saved }, { slug: 'outdoors' }],
    neighborhoods: [{ slug: 'dumbo' }],
    collections: [
      { kind: 'pick' as const, slug: 'rainy-days', updatedAt: saved },
      { kind: 'gift_guide' as const, slug: 'gift-guide', updatedAt: saved },
    ],
    giftsEnabled: true,
  };

  it('lists each page, with lastmod only where a stored time exists', () => {
    expect(pagesSitemap(app, source)).toEqual([
      { url: `${app}/` },
      { url: `${app}/new-york/browse` },
      { url: `${app}/new-york/things-to-do/cooking`, lastModified: saved },
      { url: `${app}/new-york/things-to-do/outdoors` },
      { url: `${app}/new-york/neighborhoods/dumbo` },
      { url: `${app}/picks/rainy-days`, lastModified: saved },
      { url: `${app}/gifts`, lastModified: saved },
    ]);
  });

  it('leaves out the gift guide while gifts are off', () => {
    const urls = pagesSitemap(app, { ...source, giftsEnabled: false }).map(
      (entry) => entry.url,
    );

    expect(urls).not.toContain(`${app}/gifts`);
    expect(urls).toContain(`${app}/picks/rainy-days`);
  });
});

describe('listingSitemap', () => {
  it.each([
    [experiencePath, `${app}/experiences/kayak-${id}`],
    [guidePath, `${app}/guide/kayak-${id}`],
  ])('lists each entry with no lastmod', (pathOf, url) => {
    expect(listingSitemap(app, pathOf, [{ id, slug: 'kayak' }])).toEqual([
      { url },
    ]);
  });

  it('refuses more entries than a sitemap holds', () => {
    const listings = Array.from({ length: sitemapUrlLimit + 1 }, () => ({
      id,
      slug: 'kayak',
    }));

    expect(() => listingSitemap(app, experiencePath, listings)).toThrow(
      /at most/,
    );
  });
});

describe('SitemapIdSchema', () => {
  it('refuses a sitemap that does not exist', () => {
    expect(SitemapIdSchema.safeParse('hosts').success).toBe(false);
  });
});
