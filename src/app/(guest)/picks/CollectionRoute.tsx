import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BrowseResults } from '@/components/BrowseResults';
import { LandingPage } from '@/components/LandingPage';
import { PageError } from '@/components/PageError';
import { RichText } from '@/components/RichText';
import { landingResultsId } from '@/lib/pages/landing';
import {
  collectionFallbackTitle,
  collectionHead,
  collectionPath,
  collectionView,
  type CollectionPageKind,
} from '@/lib/pages/picks';
import { browsePath, giftGuidePath } from '@/lib/routes';
import { canonicalUrl, pageMetadata } from '@/lib/seo';
import { getCollectionPage } from '@/server/collections';
import { env } from '@/server/env';
import { rethrowOrLog } from '@/server/monitoring/rethrowOrLog';

type CollectionProps = { kind: CollectionPageKind; slug: string | null };

export async function collectionMetadata({
  kind,
  slug,
}: CollectionProps): Promise<Metadata> {
  try {
    const data = await getCollectionPage(kind, slug);
    if (!data) return { title: collectionFallbackTitle(kind) };
    return pageMetadata(
      collectionHead(data.collection),
      collectionPath(kind, data.collection.slug),
    );
  } catch (error) {
    rethrowOrLog('The collection page head could not be read', error);
    // The page reads the same entry and shows the error state, which keeps this plain title as its h1.
    return { title: collectionFallbackTitle(kind) };
  }
}

/** A published Pick or the gift guide: the editor's title and intro over its experiences, in the order the editor set. */
export async function CollectionRoute({ kind, slug }: CollectionProps) {
  const path = collectionPath(kind, slug);
  let data;
  try {
    data = await getCollectionPage(kind, slug);
  } catch (error) {
    rethrowOrLog('The collection page could not be read', error);
    return (
      <PageError
        title={collectionFallbackTitle(kind)}
        alertTitle="We couldn't load this page"
        alertBody="Something went wrong on our side. Try again in a moment."
        retryHref={path}
      />
    );
  }
  if (!data) notFound();

  const { collection, experiences } = data;
  return (
    <>
      {/* The gift guide's head is fixed (whether it exists is a per-request switch), so its canonical comes with the page. */}
      {kind === 'gift_guide' ? (
        <link rel="canonical" href={canonicalUrl(env.APP_URL, giftGuidePath)} />
      ) : null}
      <LandingPage
        heading={collection.title}
        intro={
          collection.intro ? <RichText content={collection.intro} /> : null
        }
        browseHref={browsePath}
        results={
          <div id={landingResultsId} data-reveal-without-script>
            <BrowseResults {...collectionView(collection.items, experiences)} />
          </div>
        }
        body={null}
      />
    </>
  );
}
