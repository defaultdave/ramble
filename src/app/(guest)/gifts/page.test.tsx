import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateMetadata } from './page';
import { makeDriverError } from '../../../../tests/support/driverError';

// Behaviours under test, one per decision, branch or risk:
// - with gifts on and a published guide the head names /gifts as canonical, under the fixed title
// - with gifts off, or with no published guide, the head names no canonical
// - a failed switch or guide read names no canonical and logs only the digest and kind
// - the head is read per request, so building the site needs no database

const server = vi.hoisted(() => ({
  settings: vi.fn(),
  guide: vi.fn(),
  connection: vi.fn(),
  logError: vi.fn(),
}));
vi.mock('@/server/siteSettings', () => ({
  getCachedGuestSettings: server.settings,
}));
vi.mock('@/server/collections', () => ({ getCollectionPage: server.guide }));
vi.mock('next/server', () => ({ connection: server.connection }));
vi.mock('@/server/monitoring/logger', () => ({
  logger: { error: server.logError },
}));
vi.mock('./GiftGuideContent', () => ({ GiftGuideContent: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  server.settings.mockResolvedValue({ giftsEnabled: true });
  server.guide.mockResolvedValue({});
});

describe('the gift guide head', () => {
  it('names /gifts as canonical under the fixed title', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Gift guide',
      alternates: { canonical: '/gifts' },
    });
    expect(server.guide).toHaveBeenCalledExactlyOnceWith('gift_guide', null);
  });

  it.each([
    ['gifts are off', false, {}],
    ['no guide is published', true, null],
  ])('names no canonical when %s', async (_name, giftsEnabled, guide) => {
    server.settings.mockResolvedValue({ giftsEnabled });
    server.guide.mockResolvedValue(guide);

    expect(await generateMetadata()).toEqual({ title: 'Gift guide' });
  });

  it.each([
    ['switch', server.settings],
    ['guide', server.guide],
  ])(
    'names no canonical when the %s read fails, and logs only its digest and kind',
    async (_name, read) => {
      read.mockRejectedValue(makeDriverError('secret-slug'));

      expect(await generateMetadata()).toEqual({ title: 'Gift guide' });
      expect(server.logError).toHaveBeenCalledExactlyOnceWith(
        'The gift guide head could not be read',
        { digest: undefined, kind: 'Error' },
      );
      expect(JSON.stringify(server.logError.mock.calls)).not.toMatch(
        /secret|Failed query/,
      );
    },
  );

  it('waits for the request before reading anything', async () => {
    await generateMetadata();

    expect(server.connection).toHaveBeenCalledBefore(server.settings);
  });
});
