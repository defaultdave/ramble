import { shareImageCopy } from '@/lib/copy/meta';
import { experienceShareContent } from '@/lib/pages/structuredData';
import { parseExperienceAddress } from '@/lib/routes';
import { getExperiencePage } from '@/server/experiencePage';
import {
  shareImage,
  shareImageContentType,
  shareImageSize,
} from '../../shareImage';

export const alt = shareImageCopy.experienceAlt;
export const size = shareImageSize;
export const contentType = shareImageContentType;

export default async function ExperienceShareImage({
  params,
}: {
  params: Promise<{ slugAndId: string }>;
}) {
  const address = parseExperienceAddress((await params).slugAndId);
  const data = address ? await getExperiencePage(address.id) : null;
  return shareImage(experienceShareContent(data));
}
