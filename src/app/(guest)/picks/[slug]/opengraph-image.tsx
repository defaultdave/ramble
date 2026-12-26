import { shareImageCopy } from '@/lib/copy/meta';
import { pickShareContent } from '@/lib/pages/structuredData';
import { getCollectionPage } from '@/server/collections';
import {
  shareImage,
  shareImageContentType,
  shareImageSize,
} from '../../shareImage';

export const alt = shareImageCopy.pickAlt;
export const size = shareImageSize;
export const contentType = shareImageContentType;

export default async function PickShareImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const data = await getCollectionPage('pick', (await params).slug);
  return shareImage(pickShareContent(data));
}
