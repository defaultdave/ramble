/**
 * What search engines are told: whether this deployment may be indexed, the rules of
 * `/robots.txt`, the entries of the three sitemaps, and which address a page names as its own.
 */
import { z } from 'zod';
import { EntityIdSchema, SlugSchema } from './catalog';
import { collectionKinds } from './editorial';
import {
  browsePath,
  categoryPath,
  experiencePath,
  giftGuidePath,
  guidePath,
  neighborhoodPath,
  picksPath,
  type ExperienceAddress,
} from './routes';

export function isSiteIndexable(deployment: {
  SITE_INDEXING: 'on' | 'off';
  VERCEL_ENV?: string | undefined;
}): boolean {
  return (
    deployment.SITE_INDEXING === 'on' && deployment.VERCEL_ENV !== 'preview'
  );
}

export const noindexHeader = {
  key: 'X-Robots-Tag',
  value: 'noindex, nofollow',
} as const;

/** An absolute address on the site, without a query or fragment. */
export function canonicalUrl(appUrl: string, path: string): string {
  const url = new URL(path, appUrl);
  url.search = '';
  url.hash = '';
  return url.href;
}

type PageMetadata = {
  title: string;
  description?: string;
  alternates?: { canonical: string };
};

/** A page's head with the address it names as its own; a view that names none gets none. */
export function pageMetadata(
  head: { title: string; description?: string | null },
  canonicalPath: string | null,
): PageMetadata {
  const { title, description } = head;
  return {
    title,
    ...(description ? { description } : {}),
    ...(canonicalPath === null
      ? {}
      : { alternates: { canonical: canonicalPath } }),
  };
}

type Listing = ExperienceAddress & { status: string };

/** The current address of a live experience, whatever slug was asked for; none for anything else. */
export function experienceCanonicalPath(
  experience: Listing | null,
): string | null {
  return experience?.status === 'live' ? experiencePath(experience) : null;
}

/** The current address of a guide-only entry; none for anything else. */
export function guideCanonicalPath(experience: Listing | null): string | null {
  return experience?.status === 'guide_only' ? guidePath(experience) : null;
}

export const sitemapIds = ['pages', 'experiences', 'guides'] as const;
export const SitemapIdSchema = z.enum(sitemapIds);

// Rules match by prefix, so `/host` alone would also close `/hosts/...`, and `/gift` would close `/gifts`.
const privatePaths = [
  '/api',
  '/checkout',
  '/gifts/checkout',
  '/gift/',
  '/manage',
  '/orders',
  '/review',
  '/host$',
  '/host/',
  '/host?',
  '/ops',
  '/account',
  '/sign-in',
];

type RobotsFile = {
  rules: { userAgent: string; allow?: string; disallow: string | string[] };
  sitemap?: string[];
};

export function robotsFile(indexable: boolean, appUrl: string): RobotsFile {
  if (!indexable) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: privatePaths },
    sitemap: sitemapIds.map((id) => canonicalUrl(appUrl, `/sitemap/${id}.xml`)),
  };
}

/** The most addresses one sitemap file may hold; a read asks for one more, so an overflow is seen. */
export const sitemapUrlLimit = 50_000;

export const SitemapListingSchema = z.object({
  id: EntityIdSchema,
  slug: SlugSchema,
});
export type SitemapListing = z.infer<typeof SitemapListingSchema>;

export const SitemapCollectionSchema = z.object({
  kind: z.enum(collectionKinds),
  slug: SlugSchema,
  updatedAt: z.date(),
});
export type SitemapCollection = z.infer<typeof SitemapCollectionSchema>;

export type SitemapEntry = { url: string; lastModified?: Date };

type SitemapPage = { path: string; updatedAt?: Date | undefined };

/** Refuses an overflowing list: a sitemap cut short would read as pages having gone. */
function sitemapOf(
  appUrl: string,
  pages: readonly SitemapPage[],
): SitemapEntry[] {
  if (pages.length > sitemapUrlLimit) {
    throw new Error(
      `A sitemap holds at most ${String(sitemapUrlLimit)} addresses`,
    );
  }
  return pages.map(({ path, updatedAt }) => ({
    url: canonicalUrl(appUrl, path),
    ...(updatedAt ? { lastModified: updatedAt } : {}),
  }));
}

/** A category or neighborhood, with when its published copy was last saved if it has any. */
export type SitemapTerm = { slug: string; updatedAt?: Date | undefined };

export function pagesSitemap(
  appUrl: string,
  source: {
    categories: readonly SitemapTerm[];
    neighborhoods: readonly SitemapTerm[];
    /** Published collections only. */
    collections: readonly SitemapCollection[];
    /** With gifts off the gift guide answers not-found, so it is not listed. */
    giftsEnabled: boolean;
  },
): SitemapEntry[] {
  const { categories, neighborhoods, collections, giftsEnabled } = source;
  return sitemapOf(appUrl, [
    { path: '/' },
    { path: browsePath },
    ...categories.map(({ slug, updatedAt }) => ({
      path: categoryPath(slug),
      updatedAt,
    })),
    ...neighborhoods.map(({ slug, updatedAt }) => ({
      path: neighborhoodPath(slug),
      updatedAt,
    })),
    ...collections.flatMap(({ kind, slug, updatedAt }) => {
      if (kind === 'pick') return [{ path: picksPath(slug), updatedAt }];
      return giftsEnabled ? [{ path: giftGuidePath, updatedAt }] : [];
    }),
  ]);
}

/** The experiences or the guide entries. They have no stored update time, so none carries `lastmod`. */
export function listingSitemap(
  appUrl: string,
  pathOf: (listing: SitemapListing) => string,
  listings: readonly SitemapListing[],
): SitemapEntry[] {
  return sitemapOf(
    appUrl,
    listings.map((listing) => ({ path: pathOf(listing) })),
  );
}
