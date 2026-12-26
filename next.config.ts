import { withBotId } from 'botid/next/config';
import type { NextConfig } from 'next';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots';
import { botChallengeEnvKey, botChallengeIsLive } from './src/lib/botChallenge';
import { cacheProfiles } from './src/lib/cacheProfiles';
import { imageConfigFor } from './src/lib/images';
import { securityHeaders } from './src/lib/securityHeaders';
import {
  publicStoreIdFromToken,
  serverActionBodyLimit,
} from './src/lib/storage';

// This file runs outside the app, before the validated environment module can, so it reads the two
// variables directly. Unset, or any provider but vercel-blob, leaves no remote image host allowed.
const publicToken =
  process.env.STORAGE_PROVIDER === 'vercel-blob'
    ? process.env.BLOB_PUBLIC_READ_WRITE_TOKEN
    : undefined;
const publicStoreId = publicToken ? publicStoreIdFromToken(publicToken) : null;

const botChallengeLive = botChallengeIsLive(process.env.VERCEL);

const nextConfig: NextConfig = {
  env: { [botChallengeEnvKey]: String(botChallengeLive) },
  reactStrictMode: true,
  cacheComponents: true,
  // Next.js warns at build time when this is left unset beside cacheComponents.
  partialPrefetching: true,
  cacheLife: cacheProfiles,
  // Google reads a canonical only from <head>, which Next.js's own list leaves Googlebot without.
  // Setting this replaces that list, so the list is carried over.
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|Googlebot`),
  images: imageConfigFor(publicStoreId),
  // A photo upload is a form post to a Server Action; the default limit of 1 MB would refuse it.
  experimental: { serverActions: { bodySizeLimit: serverActionBodyLimit } },
  headers() {
    return Promise.resolve([
      { source: '/:path*', headers: [...securityHeaders] },
    ]);
  },
};

// Adds the rewrites that carry BotID's challenge through the site's own origin (ADR 0007). Off
// Vercel they would proxy to api.vercel.com for a challenge nothing checks.
export default botChallengeLive ? withBotId(nextConfig) : nextConfig;
