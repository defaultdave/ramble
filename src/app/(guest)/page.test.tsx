import { describe, expect, it, vi } from 'vitest';
import { metadata } from './page';

// Behaviours under test, one per decision, branch or risk:
// - the home page names its own address as canonical, resolved against the layout's metadataBase

vi.mock('./HomeContent', () => ({ HomeContent: () => null }));

describe('the home page head', () => {
  it('names the home address as canonical', () => {
    expect(metadata.alternates?.canonical).toBe('/');
  });
});
