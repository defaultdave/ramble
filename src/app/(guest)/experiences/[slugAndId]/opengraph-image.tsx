import { shareImageCopy } from '@/lib/copy/meta';
import { parseExperienceAddress } from '@/lib/routes';
import { experienceCanonicalPath } from '@/lib/seo';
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
  // A guide entry has no experience page, so it has no image here either.
  const shown = data && experienceCanonicalPath(data.experience) !== null;
  return shareImage(
    shown
      ? { title: data.experience.name, detail: data.place.neighborhood.name }
      : null,
  );
}
