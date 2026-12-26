import 'server-only';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  CategorySchema,
  EntityIdSchema,
  GuestExperienceSchema,
  HostExperienceSchema,
  NeighborhoodSchema,
  RetiredSlugSchema,
  SlugSchema,
  catalogLimits,
  guestVisibleStatuses,
  slugEntityKinds,
  type Category,
  type GuestExperience,
  type HostExperience,
  type Neighborhood,
  type RetiredSlug,
} from '@/lib/catalog';
import {
  SitemapListingSchema,
  sitemapUrlLimit,
  type SitemapListing,
} from '@/lib/seo';
import { TaxonomyTermSchema, type TaxonomyTerm } from '@/lib/taxonomy';
import { Role, requireRole, type Caller } from '@/server/auth/caller';
import { dbRead } from './client';
import { byNameThenId } from './keysetPage';
import {
  categories,
  experiences,
  neighborhoods,
  priceOptions,
  slugHistory,
} from './schema';

/** The order of a list of categories or neighborhoods: ops's place, then name, then id. */
export const termOrder = (table: typeof categories | typeof neighborhoods) => [
  asc(table.position),
  asc(table.name),
  asc(table.id),
];

// The only place that decides what a guest may see. Every guest read goes through it.
export const guestVisible = inArray(experiences.status, [
  ...guestVisibleStatuses,
]);

const adultFirst = [asc(priceOptions.kind)];

const RetiredSlugQuerySchema = z.object({
  kind: z.enum(slugEntityKinds),
  slug: SlugSchema,
});

/** Null when the ID is malformed, the row is missing, or its status is not visible to guests. */
export async function getGuestExperience(
  id: string,
): Promise<GuestExperience | null> {
  const parsedId = EntityIdSchema.safeParse(id);
  if (!parsedId.success) return null;
  const row = await dbRead.query.experiences.findFirst({
    where: and(eq(experiences.id, parsedId.data), guestVisible),
    with: {
      host: true,
      cancellationTier: true,
      priceOptions: { orderBy: adultFirst },
    },
  });
  return row ? GuestExperienceSchema.parse(row) : null;
}

/** Every experience of one guest-visible status, as its sitemap needs it. */
export async function listSitemapListings(
  status: (typeof guestVisibleStatuses)[number],
): Promise<SitemapListing[]> {
  const rows = await dbRead
    .select({ id: experiences.id, slug: experiences.slug })
    .from(experiences)
    .where(and(guestVisible, eq(experiences.status, status)))
    .orderBy(asc(experiences.id))
    .limit(sitemapUrlLimit + 1);
  return SitemapListingSchema.array().parse(rows);
}

/** Asks for each term with its place in the list and whether it is retired, for ops. */
type WithState = { withState: true };

export async function listCategories(): Promise<Category[]>;
export async function listCategories(
  options: WithState,
): Promise<TaxonomyTerm[]>;
export async function listCategories(options?: WithState) {
  const rows = await dbRead
    .select()
    .from(categories)
    .orderBy(...termOrder(categories))
    .limit(catalogLimits.categories);
  return options
    ? TaxonomyTermSchema.array().parse(rows)
    : CategorySchema.array().parse(rows);
}

export async function listNeighborhoods(): Promise<Neighborhood[]>;
export async function listNeighborhoods(
  options: WithState,
): Promise<TaxonomyTerm[]>;
export async function listNeighborhoods(options?: WithState) {
  const rows = await dbRead
    .select()
    .from(neighborhoods)
    .orderBy(...termOrder(neighborhoods))
    .limit(catalogLimits.neighborhoods);
  return options
    ? TaxonomyTermSchema.array().parse(rows)
    : NeighborhoodSchema.array().parse(rows);
}

// TODO(U-091): first caller
/**
 * Which entity used to hold this slug. Experience and host slugs repeat across entities, so for
 * those kinds this returns the most recent retirement; their addresses carry the ID and resolve by it.
 */
export async function findRetiredSlug(
  kind: RetiredSlug['entityKind'],
  slug: string,
): Promise<RetiredSlug | null> {
  const query = RetiredSlugQuerySchema.safeParse({ kind, slug });
  if (!query.success) return null;
  const [row] = await dbRead
    .select()
    .from(slugHistory)
    .where(
      and(
        eq(slugHistory.entityKind, query.data.kind),
        eq(slugHistory.slug, query.data.slug),
      ),
    )
    .orderBy(desc(slugHistory.retiredAt), asc(slugHistory.entityId))
    .limit(1);
  return row ? RetiredSlugSchema.parse(row) : null;
}

/** Every experience of the host in any status, for the host's owner. A malformed host ID lists nothing. */
export async function listHostExperiences(
  caller: Caller,
  hostId: string,
): Promise<HostExperience[]> {
  const parsedHostId = EntityIdSchema.safeParse(hostId);
  if (!parsedHostId.success) return [];
  requireRole(caller, Role.HostOwner, { hostId: parsedHostId.data });
  const rows = await dbRead.query.experiences.findMany({
    where: eq(experiences.hostId, parsedHostId.data),
    with: {
      cancellationTier: true,
      priceOptions: { orderBy: adultFirst },
    },
    orderBy: byNameThenId(experiences),
  });
  return HostExperienceSchema.array().parse(rows);
}
