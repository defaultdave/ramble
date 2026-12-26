import { ImageResponse } from 'next/og';
import { shareImageCopy } from '@/lib/copy/meta';

export const shareImageSize = { width: 1200, height: 630 };
export const shareImageContentType = 'image/png';

// The image is drawn outside the page, where the tokens' custom properties do not exist; these are
// their light values.
const color = {
  canvas: '#fbf6ee',
  text: '#211a16',
  secondary: '#5c5048',
  brand: '#a3321f',
};

export type ShareImageContent = {
  eyebrow?: string;
  title: string;
  detail?: string;
};

const clamped = (lines: number) => ({
  display: 'block' as const,
  lineClamp: lines,
  wordBreak: 'break-word' as const,
});

/** The one layout of every shared link's image; no content means no image, so nothing is named. */
export function shareImage(content: ShareImageContent | null): Response {
  if (content === null) return new Response(null, { status: 404 });
  const { eyebrow, title, detail } = content;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 80,
        backgroundColor: color.canvas,
        color: color.text,
        borderBottom: `24px solid ${color.brand}`,
      }}
    >
      <div style={{ display: 'flex', fontSize: 56, color: color.brand }}>
        {shareImageCopy.wordmark}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {eyebrow ? (
          <div style={{ ...clamped(1), fontSize: 36, color: color.secondary }}>
            {eyebrow}
          </div>
        ) : null}
        <div style={{ ...clamped(3), fontSize: 72, lineHeight: 1.15 }}>
          {title}
        </div>
        {detail ? (
          <div style={{ ...clamped(1), fontSize: 36, color: color.secondary }}>
            {detail}
          </div>
        ) : null}
      </div>
    </div>,
    shareImageSize,
  );
}
