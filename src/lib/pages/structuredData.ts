import { priceInputText } from '../money';
import { orderCurrency } from '../orders';
import { hasEnoughReviews, type Rating } from '../rating';
import { canonicalUrl, experienceCanonicalPath } from '../seo';
import { metaDescription, type ExperiencePageInput } from './experience';

type Source = Pick<ExperiencePageInput, 'experience' | 'place'> & {
  reviews: { rating: Rating | null };
};

function offersFor(amounts: readonly number[]) {
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  return low === high
    ? {
        '@type': 'Offer',
        price: priceInputText(low),
        priceCurrency: orderCurrency,
      }
    : {
        '@type': 'AggregateOffer',
        lowPrice: priceInputText(low),
        highPrice: priceInputText(high),
        priceCurrency: orderCurrency,
      };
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
  if (path === null || experience.priceOptions.length === 0) return null;
  const { rating } = reviews;
  const product = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: experience.name,
    description: metaDescription(experience, place.neighborhood.name),
    url: canonicalUrl(appUrl, path),
    offers: offersFor(
      experience.priceOptions.map(({ priceMinor }) => priceMinor),
    ),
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
