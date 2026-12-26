import { commonCopy } from '../copy/common';
import { priceInputText } from '../money';
import { orderCurrency } from '../orders';
import { priceRange } from '../pricing';
import { hasEnoughReviews, type Rating } from '../rating';
import { canonicalUrl, experienceCanonicalPath } from '../seo';
import { metaDescription, type ExperiencePageInput } from './experience';

type Source = Pick<ExperiencePageInput, 'experience' | 'place'> & {
  reviews: { rating: Rating | null };
};

function offersFor({
  lowMinor,
  highMinor,
}: NonNullable<ReturnType<typeof priceRange>>) {
  return lowMinor === highMinor
    ? {
        '@type': 'Offer',
        price: priceInputText(lowMinor),
        priceCurrency: orderCurrency,
      }
    : {
        '@type': 'AggregateOffer',
        lowPrice: priceInputText(lowMinor),
        highPrice: priceInputText(highMinor),
        priceCurrency: orderCurrency,
      };
}

export type ShareImageContent = {
  eyebrow?: string;
  title: string;
  detail?: string;
};

/** What the experience's share image names, or null for nothing there and for a guide entry. */
export function experienceShareContent(
  data: Pick<ExperiencePageInput, 'experience' | 'place'> | null,
): ShareImageContent | null {
  if (data === null || experienceCanonicalPath(data.experience) === null) {
    return null;
  }
  return { title: data.experience.name, detail: data.place.neighborhood.name };
}

/** What a Pick's share image names, or null for nothing there. */
export function pickShareContent(
  data: { collection: { title: string } } | null,
): ShareImageContent | null {
  if (data === null) return null;
  return { eyebrow: commonCopy.nav.ramblePicks, title: data.collection.title };
}

/**
 * The text of the experience page's `application/ld+json` block, or null when the page describes no
 * product: nothing there, a guide entry, or nothing to charge.
 */
export function experienceStructuredData(
  data: Source | null,
  appUrl: string,
): string | null {
  if (data === null) return null;
  const { experience, place, reviews } = data;
  const path = experienceCanonicalPath(experience);
  const range = priceRange(experience.priceOptions);
  if (path === null || range === null) return null;
  const { rating } = reviews;
  const product = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: experience.name,
    description: metaDescription(experience, place.neighborhood.name),
    url: canonicalUrl(appUrl, path),
    offers: offersFor(range),
    ...(rating !== null && hasEnoughReviews(rating)
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: rating.average.toFixed(1),
            reviewCount: rating.count,
          },
        }
      : {}),
  };
  // A host's text could otherwise close the script element; the escape reads back as the same JSON.
  return JSON.stringify(product).replaceAll('<', '\\u003c');
}
