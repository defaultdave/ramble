import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { experienceStatuses } from '@/lib/catalog';
import { collections } from '@/server/db/schema';
import {
  createFreshDatabase,
  serveNeonHttp,
  type FreshDatabase,
} from './harness';
import { catalogFixtures, unique } from './catalogFixtures';

// Behaviours under test, one per decision, branch or risk:
// - the experience sitemap read returns the live experiences only, and the guide read the guide-only ones only:
//   never a draft, one in review, a paused one, or each other's
// - the collection sitemap read returns published Picks and the published gift guide with their saved time, never a draft

let fresh: FreshDatabase;
let stopHttp: () => Promise<void>;
let client: typeof import('@/server/db/client');
let catalog: typeof import('@/server/db/catalog');
let editorial: typeof import('@/server/db/editorial');

beforeAll(async () => {
  fresh = await createFreshDatabase(process.env.DATABASE_URL_UNPOOLED ?? '');
  stopHttp = await serveNeonHttp(fresh.url);
  vi.stubEnv('DATABASE_URL', fresh.url);
  client = await import('@/server/db/client');
  catalog = await import('@/server/db/catalog');
  editorial = await import('@/server/db/editorial');
});

afterAll(async () => {
  await client.db.$client.end();
  await stopHttp();
  await fresh.dispose();
  vi.unstubAllEnvs();
});

const fixtures = catalogFixtures(() => client.db);

describe('the listing sitemap reads', () => {
  type Status = (typeof experienceStatuses)[number];
  const ids = new Map<Status, string>();

  beforeAll(async () => {
    const statuses: Status[] = [
      'draft',
      'in_review',
      'live',
      'paused',
      'guide_only',
    ];
    for (const status of statuses) {
      const row = await fixtures.insertExperience(await fixtures.parents(), {
        status,
        ...(status === 'guide_only'
          ? { linkOutUrl: 'https://host.example/' }
          : {}),
      });
      ids.set(status, row.id);
    }
  });

  it.each(['live', 'guide_only'] as const)(
    'lists the %s entries and nothing hidden',
    async (status) => {
      const listed = await catalog.listSitemapListings(status);

      expect(listed.map((row) => row.id)).toEqual([ids.get(status)]);
    },
  );
});

describe('the collection sitemap read', () => {
  it('lists published collections with their saved time, and no draft', async () => {
    const updatedAt = new Date('2026-11-02T15:00:00.000Z');
    const published = {
      status: 'published' as const,
      publishedAt: updatedAt,
      updatedAt,
    };
    const pick = unique('pick');
    const guide = unique('guide');
    await client.db.insert(collections).values([
      { kind: 'pick', slug: pick, title: 'Pick', ...published },
      { kind: 'gift_guide', slug: guide, title: 'Gifts', ...published },
      { kind: 'pick', slug: unique('draft'), title: 'Draft', status: 'draft' },
    ]);

    expect(await editorial.listSitemapCollections()).toEqual([
      { kind: 'gift_guide', slug: guide, updatedAt },
      { kind: 'pick', slug: pick, updatedAt },
    ]);
  });
});
