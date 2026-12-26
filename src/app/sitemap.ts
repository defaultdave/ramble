import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { sitemapIds } from '@/lib/seo';
import { getSitemap } from '@/server/sitemap';

export function generateSitemaps() {
  return sitemapIds.map((id) => ({ id }));
}

export default async function sitemap({
  id,
}: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  // The build has no database, so a sitemap renders when it is asked for.
  await connection();
  return getSitemap(await id);
}
