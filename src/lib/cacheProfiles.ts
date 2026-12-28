export type CacheProfile = {
  /** Seconds the browser's router cache may reuse the result without asking the server. */
  stale: number;
  /**
   * Seconds after which the server treats the entry as out of date. Next's in-memory `'use cache'`
   * handler drops it here rather than serving it stale, so the next request waits for a fresh read.
   */
  revalidate: number;
  /** Seconds after which the entry is dropped and the next request waits for a fresh read. */
  expire: number;
};

// Tags are how a publish or a booking change reaches a cached entry (cacheTags.ts). These times
// are the backstop for a missed invalidation, so they are long for content that staff edit and
// short for content that guests change. `next.config.ts` registers them, and a cached function
// names one of them in `cacheLife('<name>')`; the convention test rejects any other name.
//
// Next.js leaves an entry whose `expire` is under five minutes out of the prerendered shell and
// streams it instead. That is what the spaces-left read needs, and why it must reserve its space.
export const cacheProfiles = {
  /** Home modules, Picks, gift guide, category and neighborhood copy and names, help articles, legal documents. */
  editorial: { stale: 300, revalidate: 3_600, expire: 86_400 },
  /** The experience and guide shells and the cover photos of a page's cards. */
  catalog: { stale: 300, revalidate: 900, expire: 86_400 },
  /**
   * Short-lived schedule reads: browse results for one filter combination, and home's "On this week".
   * Each is keyed by the minute (`minuteAsOf`), so an entry is asked for during its own minute only. A
   * `revalidate` past 60 or an `expire` far past it would keep entries nobody can ask for again.
   */
  browse: { stale: 30, revalidate: 60, expire: 120 },
  /** The site banner and other ops switches that guest pages show, and an experience read that found nothing. */
  settings: { stale: 60, revalidate: 300, expire: 3_600 },
  /** A read that found nothing: a missing host or a cursor nobody can see. A production build stores nothing for it (dev keeps it), so a stream of made-up addresses fills nothing. */
  uncached: { stale: 0, revalidate: 0, expire: 0 },
  /** Spaces left for one session, read through the runtime cache. Postgres decides at reserve. */
  spacesLeft: { stale: 5, revalidate: 8, expire: 60 },
} as const satisfies Record<string, CacheProfile>;
