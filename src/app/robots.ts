import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { isSiteIndexable, robotsFile } from '@/lib/seo';
import { env } from '@/server/env';

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Answered per request, from the same settings the proxy reads for its header.
  await connection();
  return robotsFile(isSiteIndexable(env), env.APP_URL);
}
