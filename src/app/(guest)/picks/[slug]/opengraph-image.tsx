import { commonCopy } from '@/lib/copy/common';
import { shareImageCopy } from '@/lib/copy/meta';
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
  return shareImage(
    data
      ? {
          eyebrow: commonCopy.nav.ramblePicks,
          title: data.collection.title,
        }
      : null,
  );
}
