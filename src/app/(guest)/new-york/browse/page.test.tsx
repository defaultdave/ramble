import '@testing-library/jest-dom/vitest';
import { screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { browseResultsId } from '@/lib/pages/browse';
import BrowsePage, { generateMetadata } from './page';

// Behaviours under test, one per decision, branch or risk:
// - a skip link to the streamed results sits inside <noscript>, so only a browser with scripting off shows it, and it points at the id the results carry
// - the unfiltered first page names browse as canonical; a filtered or later page names none and is kept out of indexes

vi.mock('@/server/browse', () => ({ getBrowseTitle: vi.fn() }));
vi.mock('./BrowseContent', () => ({ BrowseContent: () => null }));

describe('BrowsePage', () => {
  it('offers a skip link to the results for a browser with scripting off', () => {
    const markup = renderToStaticMarkup(
      <BrowsePage
        params={Promise.resolve({})}
        searchParams={Promise.resolve({})}
      />,
    );
    const inner = /<noscript>(.*)<\/noscript>/s.exec(markup)?.[1];
    document.body.innerHTML = inner ?? '';

    expect(
      screen.getByRole('link', { name: 'Skip to results' }),
    ).toHaveAttribute('href', `#${browseResultsId}`);
  });
});

describe('the browse head', () => {
  const head = (search: Record<string, string>) =>
    generateMetadata({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(search),
    });

  it.each<Record<string, string>>([{}, { utm_source: 'mail' }])(
    'names browse as canonical for %j',
    async (search) => {
      expect(await head(search)).toHaveProperty('alternates', {
        canonical: '/new-york/browse',
      });
    },
  );

  it('names no canonical for a filtered page', async () => {
    const metadata = await head({ category: 'cooking' });

    expect(metadata).not.toHaveProperty('alternates');
    expect(metadata).toHaveProperty('robots', { index: false, follow: true });
  });
});
