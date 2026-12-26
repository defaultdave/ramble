import 'server-only';
import {
  and,
  asc,
  eq,
  getTableColumns,
  inArray,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { CacheChange } from '@/lib/cacheTags';
import { SlugSchema } from '@/lib/catalog';
import {
  CollectionInputSchema,
  CollectionSchema,
  HelpArticleInputSchema,
  HelpArticleSchema,
  HelpArticleSummarySchema,
  HomeModuleSchema,
  HomeModulesInputSchema,
  PageCopyInputSchema,
  PageCopySchema,
  changesWhenSaved,
  collectionChange,
  editorialLimits,
  picksCandidates,
  collectionIdsOf,
  collectionKindsById,
  experienceIdsOf,
  hasCollectionKindMismatch,
  hasMissingIds,
  isSameCollectionKind,
  isSingleCollection,
  pageCopyChange,
  positioned,
  publishedAtAfter,
  visibleChange,
  type Collection,
  type CollectionItem,
  type CollectionInput,
  type HelpArticle,
  type HelpArticleInput,
  type HelpArticleSummary,
  type HomeModule,
  type HomeModulesInput,
  type PageCopy,
  type PageCopyInput,
} from '@/lib/editorial';
import type { Caller } from '@/server/auth/caller';
import { updateTagsForChanges } from '@/server/cache/invalidate';
import {
  HomeGiftGuideSchema,
  HomePickIdsSchema,
  HomePickSchema,
  type HomeGiftGuide,
  type HomePick,
} from '@/lib/pages/home';
import {
  SitemapCollectionSchema,
  sitemapUrlLimit,
  type SitemapCollection,
} from '@/lib/seo';
import { experienceChoiceLimits } from '@/lib/experienceEditor';
import {
  auditFor,
  settleEntry,
  settledStatus,
  type EntryIntent,
} from '@/lib/editorialAdmin';
import {
  ExperienceChoiceSchema,
  type ExperienceChoice,
} from '@/lib/editorialCollections';
import { WriteIdSchema } from '@/lib/catalog';
import { writeAudit } from './audit';
import { guestVisible } from './catalog';
import { db, dbRead } from './client';
import {
  categories,
  collectionItems,
  collections,
  experiences,
  helpArticles,
  homeModules,
  neighborhoods,
  pages,
} from './schema';
import { lockFor } from './locks';
import { requireStaff } from './staff';

type PageCopyKind = PageCopy['kind'];

// ---- Guest reads: published content only ----

type CollectionRead = {
  /** Entries read per collection, in order; all of them without it. The count still covers every visible entry. */
  entryCap?: number;
  /** False leaves the intro rich text unread. */
  intro: boolean;
};

const collectionColumns = getTableColumns(collections);
const columnsWithoutIntro = Object.fromEntries(
  Object.entries(collectionColumns).filter(([name]) => name !== 'intro'),
) as Omit<typeof collectionColumns, 'intro'>;

/**
 * The one read of collections with their entries. One query: the entries of each collection come
 * back as an ordered JSON list beside it, with the number of entries a guest can see, so a
 * collection and its entries are read at one moment and in one round trip.
 */
async function readCollectionRows(
  where: SQL | undefined,
  forGuest: boolean,
  { entryCap, intro }: CollectionRead,
) {
  // The window count is taken before the limit, so it counts every entry that qualifies.
  const firstEntries = dbRead
    .select({
      experienceId: collectionItems.experienceId,
      note: collectionItems.note,
      position: collectionItems.position,
      total: sql<number>`(count(*) over ())::int`.as('total'),
    })
    .from(collectionItems)
    .innerJoin(experiences, eq(collectionItems.experienceId, experiences.id))
    .where(
      and(
        eq(collectionItems.collectionId, collections.id),
        forGuest ? guestVisible : undefined,
      ),
    )
    .orderBy(asc(collectionItems.position), asc(collectionItems.experienceId))
    .limit(entryCap ?? editorialLimits.collectionItems)
    .as('first_entries');
  const entries = dbRead
    .select({
      list: sql<
        CollectionItem[]
      >`coalesce(json_agg(json_build_object('experienceId', ${firstEntries.experienceId}, 'note', ${firstEntries.note}) order by ${firstEntries.position}, ${firstEntries.experienceId}), '[]'::json)`.as(
        'list',
      ),
      total: sql<number>`coalesce(max(${firstEntries.total}), 0)`.as('total'),
    })
    .from(firstEntries)
    .as('entries');
  return dbRead
    .select({
      collection: intro ? collectionColumns : columnsWithoutIntro,
      items: entries.list,
      itemCount: entries.total,
    })
    .from(collections)
    .leftJoinLateral(entries, sql`true`)
    .where(where)
    .orderBy(asc(collections.title), asc(collections.id))
    .limit(editorialLimits.listed);
}

async function readCollections(
  where: SQL | undefined,
  forGuest: boolean,
): Promise<Collection[]> {
  const rows = await readCollectionRows(where, forGuest, { intro: true });
  return CollectionSchema.array().parse(
    rows.map(({ collection, items }) => ({ ...collection, items })),
  );
}

const publishedCollection = eq(collections.status, 'published');

/**
 * The published Picks with these IDs, for the home modules that name them: the copy, the number
 * of entries a guest can see, and the first `picksCandidates` of them. A Pick that is missing or
 * still a draft is not in the answer. It never reads the intro or the entries past the cap, and
 * how many other Picks are published does not change what it finds.
 */
export async function listHomePicks(
  collectionIds: readonly string[],
): Promise<HomePick[]> {
  const ids = HomePickIdsSchema.parse(collectionIds);
  if (ids.length === 0) return [];
  const rows = await readCollectionRows(
    and(
      inArray(collections.id, ids),
      publishedCollection,
      eq(collections.kind, 'pick'),
    ),
    true,
    { entryCap: picksCandidates, intro: false },
  );
  return HomePickSchema.array().parse(
    rows.map(({ collection, items, itemCount }) => ({
      id: collection.id,
      slug: collection.slug,
      title: collection.title,
      summary: collection.summary,
      itemCount,
      experienceIds: items.map((item) => item.experienceId),
    })),
  );
}

/** Null when the slug is malformed, the Pick is missing, or it is still a draft. */
export async function getPublishedPick(
  slug: string,
): Promise<Collection | null> {
  const parsed = SlugSchema.safeParse(slug);
  if (!parsed.success) return null;
  const [pick] = await readCollections(
    and(
      publishedCollection,
      eq(collections.kind, 'pick'),
      eq(collections.slug, parsed.data),
    ),
    true,
  );
  return pick ?? null;
}

/**
 * The published gift guide as the home page reads it: the copy only. It never reads the intro or
 * the entries, which the home page does not show.
 */
export async function getHomeGiftGuide(): Promise<HomeGiftGuide | null> {
  const [guide] = await readCollectionRows(
    and(publishedCollection, eq(collections.kind, 'gift_guide')),
    true,
    { entryCap: 0, intro: false },
  );
  return guide ? HomeGiftGuideSchema.parse(guide.collection) : null;
}

export async function getPublishedGiftGuide(): Promise<Collection | null> {
  const [guide] = await readCollections(
    and(publishedCollection, eq(collections.kind, 'gift_guide')),
    true,
  );
  return guide ?? null;
}

/** Every published Pick and the gift guide, with when each was last saved. */
export async function listSitemapCollections(): Promise<SitemapCollection[]> {
  const rows = await dbRead
    .select({
      kind: collections.kind,
      slug: collections.slug,
      updatedAt: collections.updatedAt,
    })
    .from(collections)
    .where(publishedCollection)
    .orderBy(asc(collections.slug))
    .limit(sitemapUrlLimit + 1);
  return SitemapCollectionSchema.array().parse(rows);
}

/**
 * The enabled modules in order. A module that points at a collection still in draft is left out,
 * so the home page never shows an unpublished one.
 */
export async function listHomeModules(): Promise<HomeModule[]> {
  const rows = await dbRead
    .select({ module: homeModules })
    .from(homeModules)
    .leftJoin(collections, eq(homeModules.collectionId, collections.id))
    .where(
      and(
        eq(homeModules.enabled, true),
        or(isNull(homeModules.collectionId), publishedCollection),
      ),
    )
    .orderBy(asc(homeModules.position))
    .limit(editorialLimits.homeModules);
  return HomeModuleSchema.array().parse(rows.map(({ module }) => module));
}

async function readPageCopy(
  kind: PageCopyKind,
  slug: string,
  onlyPublished: boolean,
): Promise<PageCopy[]> {
  const target = kind === 'category' ? categories : neighborhoods;
  const link = kind === 'category' ? pages.categoryId : pages.neighborhoodId;
  const rows = await dbRead
    .select({ page: pages, slug: target.slug })
    .from(pages)
    .innerJoin(target, eq(link, target.id))
    .where(
      and(
        eq(target.slug, slug),
        onlyPublished ? eq(pages.status, 'published') : undefined,
      ),
    );
  return PageCopySchema.array().parse(
    rows.map(({ page, slug: targetSlug }) => ({
      ...page,
      kind,
      slug: targetSlug,
    })),
  );
}

/** Null when the slug is malformed, has no copy, or the copy is still a draft. */
export async function getPublishedPageCopy(
  kind: PageCopyKind,
  slug: string,
): Promise<PageCopy | null> {
  const parsed = SlugSchema.safeParse(slug);
  if (!parsed.success) return null;
  const [copy] = await readPageCopy(kind, parsed.data, true);
  return copy ?? null;
}

export async function listPublishedHelpArticles(): Promise<
  HelpArticleSummary[]
> {
  const rows = await dbRead
    .select()
    .from(helpArticles)
    .where(eq(helpArticles.status, 'published'))
    .orderBy(
      asc(helpArticles.position),
      asc(helpArticles.title),
      asc(helpArticles.id),
    )
    .limit(editorialLimits.listed);
  return HelpArticleSummarySchema.array().parse(rows);
}

export async function getPublishedHelpArticle(
  slug: string,
): Promise<HelpArticle | null> {
  const parsed = SlugSchema.safeParse(slug);
  if (!parsed.success) return null;
  const [row] = await dbRead
    .select()
    .from(helpArticles)
    .where(
      and(
        eq(helpArticles.slug, parsed.data),
        eq(helpArticles.status, 'published'),
      ),
    );
  return row ? HelpArticleSchema.parse(row) : null;
}

// ---- Staff reads: every status, for the editor ----

export async function listCollectionsForEditing(
  caller: Caller,
): Promise<Collection[]> {
  requireStaff(caller);
  return readCollections(undefined, false);
}

export async function listHomeModulesForEditing(
  caller: Caller,
): Promise<HomeModule[]> {
  requireStaff(caller);
  const rows = await dbRead
    .select()
    .from(homeModules)
    .orderBy(asc(homeModules.position));
  return HomeModuleSchema.array().parse(rows);
}

/** Every experience by name with its status, for the picker of a collection's entries: any status can be listed, though guests see only the live ones. */
export async function listExperienceChoicesForEditing(
  caller: Caller,
): Promise<ExperienceChoice[]> {
  requireStaff(caller);
  const rows = await dbRead
    .select({
      id: experiences.id,
      name: experiences.name,
      status: experiences.status,
    })
    .from(experiences)
    .orderBy(asc(experiences.name), asc(experiences.id))
    .limit(experienceChoiceLimits.experiences);
  return ExperienceChoiceSchema.array().parse(rows);
}

async function readPageCopyForEditing(kind: PageCopyKind): Promise<PageCopy[]> {
  const target = kind === 'category' ? categories : neighborhoods;
  const link = kind === 'category' ? pages.categoryId : pages.neighborhoodId;
  const rows = await dbRead
    .select({ page: pages, slug: target.slug })
    .from(pages)
    .innerJoin(target, eq(link, target.id))
    .orderBy(asc(target.slug))
    .limit(editorialLimits.listed);
  return PageCopySchema.array().parse(
    rows.map(({ page, slug }) => ({ ...page, kind, slug })),
  );
}

export async function listPageCopyForEditing(
  caller: Caller,
): Promise<PageCopy[]> {
  requireStaff(caller);
  return [
    ...(await readPageCopyForEditing('category')),
    ...(await readPageCopyForEditing('neighborhood')),
  ];
}

export async function listHelpArticlesForEditing(
  caller: Caller,
): Promise<HelpArticle[]> {
  requireStaff(caller);
  const rows = await dbRead
    .select()
    .from(helpArticles)
    .orderBy(
      asc(helpArticles.position),
      asc(helpArticles.title),
      asc(helpArticles.id),
    )
    .limit(editorialLimits.listed);
  return HelpArticleSchema.array().parse(rows);
}

/** One article with its draft or published body, for the editor; null when there is none. */
export async function getHelpArticleForEditing(
  caller: Caller,
  id: string,
): Promise<HelpArticle | null> {
  requireStaff(caller);
  const parsedId = WriteIdSchema.safeParse(id);
  if (!parsedId.success) return null;
  const [row] = await dbRead
    .select()
    .from(helpArticles)
    .where(eq(helpArticles.id, parsedId.data))
    .limit(1);
  return row ? HelpArticleSchema.parse(row) : null;
}

// ---- Staff writes ----
// Each save commits, then invalidates the tags of what guests could see before and after it.
// `updateTag` works only inside a Server Action, which is where these are called.

type Saved<V> = { status: 'saved'; value: V; changes: CacheChange[] };

/** Invalidates after the commit, and hands the caller the saved value without the bookkeeping. */
function finish<V, Other extends { status: string }>(
  outcome: Saved<V> | Other,
): { status: 'saved'; value: V } | Other {
  if (outcome.status !== 'saved') return outcome;
  const { value, changes } = outcome as Saved<V>;
  updateTagsForChanges(changes);
  return { status: 'saved', value };
}

export type SaveCollectionResult =
  | { status: 'saved'; value: Collection }
  | { status: 'not_found' }
  | { status: 'slug_taken' }
  | { status: 'gift_guide_exists' }
  | { status: 'unknown_experience' };

/**
 * Creates a collection (no `id`) or replaces one and its whole item list. An `id` that does not
 * match a collection of the same kind is `not_found`: a collection never changes kind.
 */
export async function saveCollection(
  caller: Caller,
  input: CollectionInput,
): Promise<SaveCollectionResult> {
  requireStaff(caller);
  const parsed = CollectionInputSchema.parse(input);
  const outcome = await db.transaction(async (tx) => {
    // Writers of one slug, and of the gift guide, take turns: the loser reads the winner's row
    // after the lock and answers `slug_taken` or `gift_guide_exists` instead of tripping the index.
    await lockFor(tx, `editorial:collection-slug:${parsed.slug}`);
    if (isSingleCollection(parsed.kind))
      await lockFor(tx, 'editorial:gift-guide');
    const [before] = parsed.id
      ? await tx
          .select()
          .from(collections)
          .where(eq(collections.id, parsed.id))
          .for('update')
      : [];
    if (
      parsed.id &&
      (!before || !isSameCollectionKind(before.kind, parsed.kind))
    ) {
      return { status: 'not_found' } as const;
    }

    const notThis = before ? ne(collections.id, before.id) : undefined;
    const [slugClash] = await tx
      .select({ id: collections.id })
      .from(collections)
      .where(and(eq(collections.slug, parsed.slug), notThis))
      .limit(1);
    if (slugClash) return { status: 'slug_taken' } as const;
    if (isSingleCollection(parsed.kind)) {
      const [other] = await tx
        .select({ id: collections.id })
        .from(collections)
        .where(and(eq(collections.kind, 'gift_guide'), notThis))
        .limit(1);
      if (other) return { status: 'gift_guide_exists' } as const;
    }

    const experienceIds = experienceIdsOf(parsed.items);
    if (experienceIds.length > 0) {
      const found = await tx
        .select({ id: experiences.id })
        .from(experiences)
        .where(inArray(experiences.id, experienceIds));
      if (
        hasMissingIds(
          experienceIds,
          found.map(({ id }) => id),
        )
      ) {
        return { status: 'unknown_experience' } as const;
      }
    }

    const stamp = publishedAtAfter(before, parsed.status);
    const values = {
      kind: parsed.kind,
      slug: parsed.slug,
      title: parsed.title,
      summary: parsed.summary,
      intro: parsed.intro,
      status: parsed.status,
      publishedAt: stamp === 'now' ? sql`now()` : stamp,
      updatedAt: sql`now()`,
    };
    const [row] = before
      ? await tx
          .update(collections)
          .set(values)
          .where(eq(collections.id, before.id))
          .returning()
      : await tx.insert(collections).values(values).returning();
    if (!row) throw new Error('The collection write returned no row');

    await tx
      .delete(collectionItems)
      .where(eq(collectionItems.collectionId, row.id));
    if (parsed.items.length > 0) {
      await tx.insert(collectionItems).values(
        positioned(parsed.items).map((item) => ({
          collectionId: row.id,
          ...item,
        })),
      );
    }

    return {
      status: 'saved',
      value: CollectionSchema.parse({ ...row, items: parsed.items }),
      changes: changesWhenSaved(
        before &&
          visibleChange(
            before.status,
            collectionChange(before.kind, before.slug),
          ),
        visibleChange(
          parsed.status,
          collectionChange(parsed.kind, parsed.slug),
        ),
      ),
    } as const;
  });
  return finish(outcome);
}

export type SaveHomeModulesResult =
  | { status: 'saved'; value: HomeModule[] }
  | { status: 'unknown_collection' }
  | { status: 'collection_kind_mismatch' };

/** Replaces the whole home page: the position of a module is its place in the list. */
export async function saveHomeModules(
  caller: Caller,
  input: HomeModulesInput,
): Promise<SaveHomeModulesResult> {
  requireStaff(caller);
  const parsed = HomeModulesInputSchema.parse(input);
  const collectionIds = collectionIdsOf(parsed);
  const outcome = await db.transaction(async (tx) => {
    // Two replacements of the whole list take turns, or both would insert the same positions.
    await lockFor(tx, 'editorial:home-modules');
    if (collectionIds.length > 0) {
      const found = await tx
        .select({ id: collections.id, kind: collections.kind })
        .from(collections)
        .where(inArray(collections.id, collectionIds));
      if (
        hasMissingIds(
          collectionIds,
          found.map(({ id }) => id),
        )
      ) {
        return { status: 'unknown_collection' } as const;
      }
      if (hasCollectionKindMismatch(parsed, collectionKindsById(found))) {
        return { status: 'collection_kind_mismatch' } as const;
      }
    }
    await tx.delete(homeModules);
    if (parsed.length > 0) {
      await tx.insert(homeModules).values(positioned(parsed));
    }
    const rows = await tx
      .select()
      .from(homeModules)
      .orderBy(asc(homeModules.position));
    return {
      status: 'saved',
      value: HomeModuleSchema.array().parse(rows),
      changes: [{ kind: 'homeModules' }] satisfies CacheChange[],
    } as const;
  });
  return finish(outcome);
}

export type SavePageCopyResult =
  { status: 'saved'; value: PageCopy } | { status: 'unknown_target' };

/**
 * Creates the copy of a category or neighborhood page, or replaces what it has, and writes an
 * audit row in the same transaction. With an `intent` (the editor's buttons) a replacement takes
 * its status from the row locked here, not the form's copy, so a stale tab saving a draft cannot
 * unpublish what another tab published.
 */
export async function savePageCopy(
  caller: Caller,
  input: PageCopyInput,
  intent?: EntryIntent,
): Promise<SavePageCopyResult> {
  requireStaff(caller);
  const parsed = PageCopyInputSchema.parse(input);
  const isCategory = parsed.kind === 'category';
  const outcome = await db.transaction(async (tx) => {
    // A first save of the same page by two writers takes turns, so the second one replaces.
    await lockFor(tx, `editorial:page-copy:${parsed.kind}:${parsed.targetId}`);
    const target = isCategory ? categories : neighborhoods;
    const [owner] = await tx
      .select({ slug: target.slug })
      .from(target)
      .where(eq(target.id, parsed.targetId));
    if (!owner) return { status: 'unknown_target' } as const;

    const [before] = await tx
      .select()
      .from(pages)
      .where(
        eq(
          isCategory ? pages.categoryId : pages.neighborhoodId,
          parsed.targetId,
        ),
      )
      .for('update');

    const status = settledStatus(intent, before, parsed.status);
    const stamp = publishedAtAfter(before, status);
    const values = {
      heading: parsed.heading,
      metaDescription: parsed.metaDescription,
      intro: parsed.intro,
      body: parsed.body,
      status,
      publishedAt: stamp === 'now' ? sql`clock_timestamp()` : stamp,
      updatedAt: sql`clock_timestamp()`,
    };
    const [row] = before
      ? await tx
          .update(pages)
          .set(values)
          .where(eq(pages.id, before.id))
          .returning()
      : await tx
          .insert(pages)
          .values({
            ...values,
            categoryId: isCategory ? parsed.targetId : null,
            neighborhoodId: isCategory ? null : parsed.targetId,
          })
          .returning();
    if (!row) throw new Error('The page copy write returned no row');
    const audit = auditFor(
      caller.userId,
      before?.status,
      status,
      row.id,
      'page_copy',
    );
    if (audit) await writeAudit(tx, audit);

    const change = pageCopyChange(parsed.kind, owner.slug);
    return {
      status: 'saved',
      value: PageCopySchema.parse({
        ...row,
        kind: parsed.kind,
        slug: owner.slug,
      }),
      changes: changesWhenSaved(
        before && visibleChange(before.status, change),
        visibleChange(status, change),
      ),
    } as const;
  });
  return finish(outcome);
}

export type SaveHelpArticleResult =
  | { status: 'saved'; value: HelpArticle }
  | { status: 'not_found' }
  | { status: 'slug_taken' }
  | { status: 'empty_body' };

/**
 * Creates an article (no `id`) or replaces one, and writes an audit row in the same transaction
 * for a signed-in caller. With an `intent` (the editor's buttons) a replacement settles status and
 * position against the row locked here, not the form's copy: a stale tab saving a draft cannot
 * unpublish what another tab published. A body with no text cannot stay published: `empty_body`.
 */
export async function saveHelpArticle(
  caller: Caller,
  input: HelpArticleInput,
  intent?: EntryIntent,
): Promise<SaveHelpArticleResult> {
  requireStaff(caller);
  const parsed = HelpArticleInputSchema.parse(input);
  const outcome = await db.transaction(async (tx) => {
    await lockFor(tx, `editorial:help-slug:${parsed.slug}`);
    const [before] = parsed.id
      ? await tx
          .select()
          .from(helpArticles)
          .where(eq(helpArticles.id, parsed.id))
          .for('update')
      : [];
    if (parsed.id && !before) return { status: 'not_found' } as const;

    const [slugClash] = await tx
      .select({ id: helpArticles.id })
      .from(helpArticles)
      .where(
        and(
          eq(helpArticles.slug, parsed.slug),
          before ? ne(helpArticles.id, before.id) : undefined,
        ),
      )
      .limit(1);
    if (slugClash) return { status: 'slug_taken' } as const;

    const settled = settleEntry(intent, before, parsed);
    if (settled.kind === 'empty_body') return { status: 'empty_body' } as const;

    const stamp = publishedAtAfter(before, settled.status);
    const values = {
      slug: parsed.slug,
      title: parsed.title,
      summary: parsed.summary,
      body: parsed.body,
      position: settled.position,
      status: settled.status,
      publishedAt: stamp === 'now' ? sql`now()` : stamp,
      updatedAt: sql`now()`,
    };
    const [row] = before
      ? await tx
          .update(helpArticles)
          .set(values)
          .where(eq(helpArticles.id, before.id))
          .returning()
      : await tx.insert(helpArticles).values(values).returning();
    if (!row) throw new Error('The help article write returned no row');
    const audit = auditFor(
      caller.userId,
      before?.status,
      settled.status,
      row.id,
    );
    if (audit) await writeAudit(tx, audit);

    const change: CacheChange = { kind: 'helpArticles' };
    return {
      status: 'saved',
      value: HelpArticleSchema.parse(row),
      changes: changesWhenSaved(
        before && visibleChange(before.status, change),
        visibleChange(settled.status, change),
      ),
    } as const;
  });
  return finish(outcome);
}
