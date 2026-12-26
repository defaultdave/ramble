import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { notFound } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  experience,
  id,
  idWithLetters,
  place,
} from '../../../../../tests/support/fixtures/experience';
import ExperienceRoute, {
  generateMetadata,
  generateStaticParams,
} from './page';
import { makeDriverError } from '../../../../../tests/support/driverError';

// Behaviours under test, one per decision, branch or risk:
// - an address that is not a slug and an ID is a not-found, before anything is read
// - an experience that is not visible to guests, and a guide entry, are a not-found
// - a visible experience holds one structured data block, and the error view holds none
// - a visible experience renders its page, with the gift entry only while gifts are on
// - the reviews block is on the page from five reviews, with the first names of the bookers, and absent below
// - the upcoming dates sit under their heading and are handed the experience, its prices, the book link, the address's query unread, and the page's own address
// - the booking controls are handed the experience's booking basics (paused as settings say), the address's query unread, and the page's own address
// - a failed read logs only the digest and kind and renders the error state, which retries at the page's own address
// - a framework control-flow error is rethrown and not logged
// - the head names the experience, describes it, and names its current address as canonical; a not-found or error head names none; a failed read falls back to the plain title and logs only its digest and kind, as the page does

const server = vi.hoisted(() => ({
  page: vi.fn(),
  settings: vi.fn(),
  logError: vi.fn(),
}));
vi.mock('@/server/experiencePage', () => ({ getExperiencePage: server.page }));
vi.mock('@/server/siteSettings', () => ({
  getCachedGuestSettings: server.settings,
}));
vi.mock('@/server/monitoring/logger', () => ({
  logger: { error: server.logError },
}));
// An async Server Component cannot render under Testing Library; its own test covers it.
const dates = vi.hoisted(() => ({ content: vi.fn() }));
vi.mock('./UpcomingSessionsContent', () => ({
  UpcomingSessionsContent: (props: unknown) => {
    dates.content(props);
    return <p>Dates stub</p>;
  },
}));

const booking = vi.hoisted(() => ({ content: vi.fn() }));
vi.mock('./BookingContent', () => ({
  BookingContent: (props: unknown) => {
    booking.content(props);
    return <p>Booking stub</p>;
  },
}));

const address = `sunset-kayak-${id(1)}`;
const props = (slugAndId: string) => ({
  params: Promise.resolve({ slugAndId }),
  searchParams: Promise.resolve({}),
});

const notFoundDigest = expect.stringContaining(
  'NEXT_HTTP_ERROR_FALLBACK;404',
) as string;

const driverError = makeDriverError('secret-id', { withCause: true });

beforeEach(() => {
  vi.clearAllMocks();
  server.page.mockResolvedValue({
    experience: experience(),
    photos: [],
    place,
    reviews: { rating: null, rows: [] },
  });
  server.settings.mockResolvedValue({ giftsEnabled: true, bannerText: null });
});

describe('the experience route', () => {
  it('prerenders one placeholder address, so the route has a shell', () => {
    expect(generateStaticParams()).toEqual([{ slugAndId: 'sample' }]);
  });

  it.each(['sample', '', id(1), `kayak-${id(1)}-x`])(
    'is a not-found for the address %j, and reads nothing',
    async (slugAndId) => {
      await expect(ExperienceRoute(props(slugAndId))).rejects.toMatchObject({
        digest: notFoundDigest,
      });
      expect(server.page).not.toHaveBeenCalled();
    },
  );

  it('reads the experience by the ID in the address, lower-cased', async () => {
    await ExperienceRoute(props(`sunset-kayak-${idWithLetters.toUpperCase()}`));

    expect(server.page).toHaveBeenCalledExactlyOnceWith(idWithLetters);
  });

  it('is a not-found when the experience is not visible to guests', async () => {
    server.page.mockResolvedValue(null);

    await expect(ExperienceRoute(props(address))).rejects.toMatchObject({
      digest: notFoundDigest,
    });
  });

  it('is a not-found for a guide entry, which has its own page', async () => {
    server.page.mockResolvedValue({
      experience: experience({
        status: 'guide_only',
        linkOutUrl: 'https://host.example/',
      }),
      photos: [],
      place,
      reviews: { rating: null, rows: [] },
    });

    await expect(ExperienceRoute(props(address))).rejects.toMatchObject({
      digest: notFoundDigest,
    });
  });

  it('renders the page of a visible experience, with the gift entry while gifts are on', async () => {
    render(await ExperienceRoute(props(address)));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Sunset kayak on the Hudson',
    );
    expect(
      screen.getByRole('link', { name: 'Give this as a gift' }),
    ).toHaveAttribute('href', `/gifts/checkout/${id(1)}`);
  });

  it.each([
    { view: 'the page', failed: false, blocks: 1 },
    { view: 'the error view', failed: true, blocks: 0 },
  ])(
    'holds $blocks structured data block(s) on $view',
    async ({ failed, blocks }) => {
      if (failed) server.page.mockRejectedValue(driverError);

      const { container } = render(await ExperienceRoute(props(address)));

      const scripts = container.querySelectorAll(
        'script[type="application/ld+json"]',
      );
      expect(scripts).toHaveLength(blocks);
      expect(
        [...scripts].map(
          (script) => (JSON.parse(script.textContent) as { url: string }).url,
        ),
      ).toEqual(
        failed
          ? []
          : [`http://localhost:3000/experiences/sunset-kayak-${id(1)}`],
      );
    },
  );

  it.each([
    { count: 5, shown: true },
    { count: 4, shown: false },
  ])(
    'shows the reviews section for $count reviews: $shown',
    async ({ count, shown }) => {
      server.page.mockResolvedValue({
        experience: experience(),
        photos: [],
        place,
        reviews: {
          rating: { average: 4.5, count },
          rows: [
            {
              id: id(9),
              rating: 5,
              body: 'Lovely evening.',
              createdAt: new Date('2026-11-01T15:00:00Z'),
              guestName: 'Pat Rivera',
            },
          ],
        },
      });

      render(await ExperienceRoute(props(address)));

      expect(screen.queryByRole('region', { name: 'Reviews' }) !== null).toBe(
        shown,
      );
      expect(screen.queryByText('Pat') !== null).toBe(shown);
      expect(screen.queryByText(/Rivera/)).toBeNull();
    },
  );

  it('puts the streamed dates under their heading, with what they read and the way back', async () => {
    const searchParams = Promise.resolve({ date: '2026-10-24' });

    render(await ExperienceRoute({ ...props(address), searchParams }));

    const section = screen.getByRole('region', { name: 'Upcoming dates' });
    expect(section).toHaveTextContent('Dates stub');
    expect(dates.content).toHaveBeenCalledExactlyOnceWith({
      upcoming: {
        experienceId: id(1),
        priceOptions: [{ priceMinor: 6500, usesSpace: true }],
      },
      searchParams,
      retryHref: `/experiences/${address}`,
    });
  });

  it.each([false, true])(
    'hands the booking controls the basics, with bookings paused %s as settings say',
    async (bookingsPaused) => {
      server.settings.mockResolvedValue({
        giftsEnabled: true,
        bookingsPaused,
        bannerText: null,
      });
      const searchParams = Promise.resolve({ date: '2026-10-24' });

      render(await ExperienceRoute({ ...props(address), searchParams }));

      expect(screen.getByText('Booking stub')).toBeVisible();
      expect(booking.content).toHaveBeenCalledExactlyOnceWith({
        basics: expect.objectContaining({
          experienceId: id(1),
          title: 'Sunset kayak on the Hudson',
          paused: bookingsPaused,
          giftsEnabled: true,
        }) as unknown,
        searchParams,
        retryHref: `/experiences/${address}`,
      });
    },
  );

  it('has no gift entry while gifts are off', async () => {
    server.settings.mockResolvedValue({
      giftsEnabled: false,
      bannerText: null,
    });

    render(await ExperienceRoute(props(address)));

    expect(
      screen.queryByRole('link', { name: 'Give this as a gift' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ['the experience', () => server.page.mockRejectedValue(driverError)],
    ['the settings', () => server.settings.mockRejectedValue(driverError)],
  ])(
    'logs only the digest and kind of a failed read of %s and renders the error state',
    async (_name, fail) => {
      fail();

      render(await ExperienceRoute(props(address)));

      expect(server.logError).toHaveBeenCalledExactlyOnceWith(
        'The experience page could not be read',
        { digest: undefined, kind: 'Error' },
      );
      expect(JSON.stringify(server.logError.mock.calls)).not.toMatch(
        /secret|Failed query/,
      );
      expect(screen.getByRole('alert')).toHaveTextContent(
        "We couldn't load this experience",
      );
      expect(
        screen.getByRole('button', { name: 'Try again' }).closest('form'),
      ).toHaveAttribute('action', `/experiences/${address}`);
    },
  );

  it('logs the digest and kind a cached read carries', async () => {
    server.page.mockRejectedValue(
      Object.assign(new Error('secret-id'), { digest: '1234567' }),
    );

    render(await ExperienceRoute(props(address)));

    expect(server.logError).toHaveBeenCalledExactlyOnceWith(
      'The experience page could not be read',
      { digest: '1234567', kind: 'Error' },
    );
  });

  it('rethrows a framework control-flow error and logs nothing', async () => {
    server.page.mockImplementation(() => {
      notFound();
    });

    await expect(ExperienceRoute(props(address))).rejects.toMatchObject({
      digest: notFoundDigest,
    });
    expect(server.logError).not.toHaveBeenCalled();
  });
});

describe('the experience head', () => {
  it('names the experience and describes it from its opening', async () => {
    expect(await generateMetadata(props(address))).toEqual({
      title: 'Sunset kayak on the Hudson',
      description: 'Paddle out as the light goes gold.',
      alternates: { canonical: `/experiences/sunset-kayak-${id(1)}` },
    });
  });

  it('names the current slug as canonical for an outdated address', async () => {
    expect(await generateMetadata(props(`old-name-${id(1)}`))).toHaveProperty(
      'alternates',
      {
        canonical: `/experiences/sunset-kayak-${id(1)}`,
      },
    );
  });

  it('names no canonical when the settings cannot be read, as the page shows its error view', async () => {
    server.settings.mockRejectedValue(driverError);

    expect(await generateMetadata(props(address))).toEqual({
      title: 'Experience',
    });
  });

  it('is the not-found title for an address that is not one, without reading', async () => {
    expect(await generateMetadata(props('sample'))).toEqual({
      title: 'Experience not found',
    });
    expect(server.page).not.toHaveBeenCalled();
  });

  it('is the not-found title when the experience is not there', async () => {
    server.page.mockResolvedValue(null);

    expect(await generateMetadata(props(address))).toEqual({
      title: 'Experience not found',
    });
  });

  it('falls back to the plain title when the read fails, and logs only its digest and kind', async () => {
    server.page.mockRejectedValue(driverError);

    expect(await generateMetadata(props(address))).toEqual({
      title: 'Experience',
    });
    expect(server.logError).toHaveBeenCalledExactlyOnceWith(
      'The experience head could not be read',
      { digest: undefined, kind: 'Error' },
    );
    expect(JSON.stringify(server.logError.mock.calls)).not.toMatch(
      /secret|Failed query/,
    );
  });

  it('rethrows a framework control-flow error', async () => {
    server.page.mockImplementation(() => {
      notFound();
    });

    await expect(generateMetadata(props(address))).rejects.toMatchObject({
      digest: notFoundDigest,
    });
  });
});
