import { describe, expect, it } from 'vitest';
import {
  experience,
  id,
  place,
} from '../../../tests/support/fixtures/experience';
import type { GuestExperience } from '../catalog';
import type { Rating } from '../rating';
import {
  experienceShareContent,
  experienceStructuredData,
  pickShareContent,
} from './structuredData';

// Behaviours under test, one per decision, branch or risk:
// - the block is a Product with its name, description, and canonical address on the site
// - one price is an Offer, two that differ are an AggregateOffer with the low and high, in USD from cents
// - the rating is there from five reviews, with the page's average and count, and absent otherwise
// - nothing there, a guide entry, and an experience with no price have no block
// - a host's text cannot close the script element or add markup, and reads back unchanged
// - a free option that takes no space does not set the low price
// - a Pick's share image names Ramble Picks and its title, and nothing for a missing Pick
// - the share image names a live experience and its neighborhood, and nothing for a missing one or a guide entry

const appUrl = 'https://ramble.example';

const source = (
  overrides: Partial<GuestExperience> = {},
  rating: Rating | null = null,
) => ({
  experience: experience(overrides),
  place,
  reviews: { rating },
});

const parsed = (data: ReturnType<typeof source>) =>
  JSON.parse(experienceStructuredData(data, appUrl) ?? 'null') as Record<
    string,
    unknown
  >;

const price = (kind: 'adult' | 'child', priceMinor: number) => ({
  id: id(kind === 'adult' ? 6 : 7),
  experienceId: id(1),
  kind,
  priceMinor,
  usesSpace: true,
});

describe('experienceStructuredData', () => {
  it('describes a live experience as a Product at its canonical address', () => {
    expect(parsed(source())).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Sunset kayak on the Hudson',
      description: 'Paddle out as the light goes gold.',
      url: `https://ramble.example/experiences/sunset-kayak-${id(1)}`,
      offers: { '@type': 'Offer', price: '65', priceCurrency: 'USD' },
    });
  });

  it.each([
    {
      shape: 'two options at one price',
      options: [price('adult', 1250), price('child', 1250)],
      offers: { '@type': 'Offer', price: '12.50' },
    },
    {
      shape: 'two prices',
      options: [price('adult', 120000), price('child', 4505)],
      offers: {
        '@type': 'AggregateOffer',
        lowPrice: '45.05',
        highPrice: '1200',
      },
    },
    {
      shape: 'a free child',
      options: [price('adult', 3000), price('child', 0)],
      offers: { '@type': 'AggregateOffer', lowPrice: '0', highPrice: '30' },
    },
    {
      shape: 'a free adult who takes no space beside a paid child',
      options: [
        { ...price('adult', 0), usesSpace: false },
        price('child', 4500),
      ],
      offers: { '@type': 'Offer', price: '45' },
    },
  ])('offers $shape', ({ options, offers }) => {
    expect(parsed(source({ priceOptions: options }))['offers']).toEqual({
      ...offers,
      priceCurrency: 'USD',
    });
  });

  it.each([
    { reviews: 'no', rating: null, expected: undefined },
    {
      reviews: 'four',
      rating: { average: 4.75, count: 4 },
      expected: undefined,
    },
    {
      reviews: 'five',
      rating: { average: 4.64, count: 5 },
      expected: {
        '@type': 'AggregateRating',
        ratingValue: '4.6',
        reviewCount: 5,
      },
    },
  ])('rates an experience with $reviews reviews', ({ rating, expected }) => {
    expect(parsed(source({}, rating))['aggregateRating']).toEqual(expected);
  });

  it.each([
    { nothing: 'a missing experience', data: null },
    { nothing: 'a guide entry', data: source({ status: 'guide_only' }) },
    { nothing: 'no price', data: source({ priceOptions: [] }) },
  ])('has no block for $nothing', ({ data }) => {
    expect(experienceStructuredData(data, appUrl)).toBeNull();
  });

  it('keeps a host’s markup inside the JSON', () => {
    const text = '</script><script>alert(1)</script> <!-- & "quoted"';
    const data = source({ name: text, description: text });

    const block = experienceStructuredData(data, appUrl);

    expect(block).not.toContain('<');
    expect(parsed(data)).toMatchObject({ name: text, description: text });
  });
});

describe('experienceShareContent', () => {
  it.each([
    {
      shown: 'a live experience',
      data: source(),
      expected: { title: 'Sunset kayak on the Hudson', detail: 'Tribeca' },
    },
    { shown: 'a missing experience', data: null, expected: null },
    {
      shown: 'a guide entry',
      data: source({ status: 'guide_only' }),
      expected: null,
    },
  ])('answers for $shown', ({ data, expected }) => {
    expect(experienceShareContent(data)).toEqual(expected);
  });
});

describe('pickShareContent', () => {
  it.each([
    {
      shown: 'a published Pick',
      data: { collection: { title: 'For a rainy day' } },
      expected: { eyebrow: 'Ramble Picks', title: 'For a rainy day' },
    },
    { shown: 'a missing Pick', data: null, expected: null },
  ])('answers for $shown', ({ data, expected }) => {
    expect(pickShareContent(data)).toEqual(expected);
  });
});
