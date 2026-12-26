import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BookingPanelSkeleton } from '@/components/BookingPanel';
import { BookingSlots, ExperiencePage } from '@/components/ExperiencePage';
import { PageError } from '@/components/PageError';
import { UpcomingSessionsSkeleton } from '@/components/UpcomingSessions';
import {
  buildExperiencePage,
  experienceHead,
  fallbackTitle,
  notFoundTitle,
} from '@/lib/pages/experience';
import { experienceStructuredData } from '@/lib/pages/structuredData';
import { experiencePath, parseExperienceAddress } from '@/lib/routes';
import { experienceCanonicalPath, pageMetadata } from '@/lib/seo';
import { env } from '@/server/env';
import { getExperiencePage } from '@/server/experiencePage';
import { rethrowOrLog } from '@/server/monitoring/rethrowOrLog';
import { getCachedGuestSettings } from '@/server/siteSettings';
import { BookingContent } from './BookingContent';
import { UpcomingSessionsContent } from './UpcomingSessionsContent';

export function generateStaticParams() {
  return [{ slugAndId: 'sample' }];
}

export async function generateMetadata({
  params,
}: PageProps<'/experiences/[slugAndId]'>): Promise<Metadata> {
  const address = parseExperienceAddress((await params).slugAndId);
  if (!address) return { title: notFoundTitle };
  try {
    // The settings are read here too: when the page cannot read them it shows its error view, which names no canonical address.
    const [data] = await Promise.all([
      getExperiencePage(address.id),
      getCachedGuestSettings(),
    ]);
    return pageMetadata(
      experienceHead(data),
      experienceCanonicalPath(data?.experience ?? null),
    );
  } catch (error) {
    rethrowOrLog('The experience head could not be read', error);
    // The page reads the same entry and shows the error state; the head only falls back to the plain title.
    return { title: fallbackTitle };
  }
}

export default async function ExperienceRoute({
  params,
  searchParams,
}: PageProps<'/experiences/[slugAndId]'>) {
  const address = parseExperienceAddress((await params).slugAndId);
  if (!address) notFound();

  let view;
  let structuredData;
  try {
    const [data, settings] = await Promise.all([
      getExperiencePage(address.id),
      getCachedGuestSettings(),
    ]);
    view = data
      ? buildExperiencePage({
          ...data,
          giftsEnabled: settings.giftsEnabled,
          bookingsPaused: settings.bookingsPaused,
        })
      : null;
    structuredData = experienceStructuredData(data, env.APP_URL);
  } catch (error) {
    rethrowOrLog('The experience page could not be read', error);
    return (
      <PageError
        title="Experience"
        alertTitle="We couldn't load this experience"
        alertBody="Something went wrong on our side. Try again in a moment."
        retryHref={experiencePath(address)}
      />
    );
  }

  if (!view) notFound();
  return (
    <>
      {structuredData === null ? null : (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredData }}
        />
      )}
      <ExperiencePage
        view={view}
        dates={
          <Suspense fallback={<UpcomingSessionsSkeleton />}>
            <UpcomingSessionsContent
              upcoming={view.upcoming}
              searchParams={searchParams}
              retryHref={experiencePath(address)}
            />
          </Suspense>
        }
        booking={
          <Suspense
            fallback={
              <BookingSlots bar={null} panel={<BookingPanelSkeleton />} />
            }
          >
            <BookingContent
              basics={view.booking}
              searchParams={searchParams}
              retryHref={experiencePath(address)}
            />
          </Suspense>
        }
      />
    </>
  );
}
