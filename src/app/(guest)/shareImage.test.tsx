// @vitest-environment node
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  experience,
  id,
  place,
} from '../../../tests/support/fixtures/experience';
import ExperienceShareImage from './experiences/[slugAndId]/opengraph-image';
import PickShareImage from './picks/[slug]/opengraph-image';

// Behaviours under test, one per decision, branch or risk:
// - a live experience and a published Pick answer a 1200 by 630 PNG that names them
// - a very long name, with no space to break at, still answers an image of the same size
// - a hidden or unknown experience, a guide entry, a malformed address, and a draft or unknown Pick answer 404 with no body

const server = vi.hoisted(() => ({ experience: vi.fn(), pick: vi.fn() }));
vi.mock('@/server/experiencePage', () => ({
  getExperiencePage: server.experience,
}));
vi.mock('@/server/collections', () => ({ getCollectionPage: server.pick }));

const drawn = vi.hoisted(() => ({ element: vi.fn() }));
vi.mock('next/og', async (importOriginal) => {
  const { ImageResponse } = await importOriginal<typeof import('next/og')>();
  return {
    ImageResponse: class extends ImageResponse {
      constructor(...args: ConstructorParameters<typeof ImageResponse>) {
        drawn.element(args[0]);
        super(...args);
      }
    },
  };
});

const address = `sunset-kayak-${id(1)}`;
const longName = 'Supercalifragilisticexpialidocious'.repeat(12);

const found = (name: string, status = 'live') => ({
  experience: experience({
    name,
    status: status as 'live' | 'guide_only',
  }),
  place,
});

const drawExperience = (slugAndId = address) =>
  ExperienceShareImage({ params: Promise.resolve({ slugAndId }) });
const drawPick = (slug = 'rainy-days') =>
  PickShareImage({ params: Promise.resolve({ slug }) });

async function pngSize(response: Response) {
  const bytes = Buffer.from(await response.arrayBuffer());
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('the share images', () => {
  it.each([
    {
      kind: 'an experience',
      read: () => server.experience.mockResolvedValue(found('Sunset kayak')),
      draw: drawExperience,
      named: ['ramble', 'Sunset kayak', 'Tribeca'],
    },
    {
      kind: 'a long name',
      read: () => server.experience.mockResolvedValue(found(longName)),
      draw: drawExperience,
      named: ['ramble', longName],
    },
    {
      kind: 'a Pick',
      read: () =>
        server.pick.mockResolvedValue({
          collection: { title: 'For a rainy day' },
        }),
      draw: drawPick,
      named: ['ramble', 'Ramble Picks', 'For a rainy day'],
    },
  ])('answers an image for $kind', async ({ read, draw, named }) => {
    read();

    const response = await draw();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(await pngSize(response)).toEqual({ width: 1200, height: 630 });
    const markup = renderToStaticMarkup(
      drawn.element.mock.calls[0]?.[0] as ReactNode,
    );
    for (const text of named) expect(markup).toContain(text);
  });

  it.each([
    {
      kind: 'a hidden or unknown experience',
      read: () => server.experience.mockResolvedValue(null),
      draw: () => drawExperience(),
    },
    {
      kind: 'a guide entry',
      read: () =>
        server.experience.mockResolvedValue(
          found('Sunset kayak', 'guide_only'),
        ),
      draw: () => drawExperience(),
    },
    {
      kind: 'a malformed address',
      read: () => undefined,
      draw: () => drawExperience('sample'),
    },
    {
      kind: 'a draft or unknown Pick',
      read: () => server.pick.mockResolvedValue(null),
      draw: () => drawPick(),
    },
  ])('answers 404 and draws nothing for $kind', async ({ read, draw }) => {
    read();

    const response = await draw();

    expect(response.status).toBe(404);
    expect(response.body).toBeNull();
    expect(drawn.element).not.toHaveBeenCalled();
  });
});
