import { describe, expect, it } from 'vitest';
import { assignLibrarySlugs, libraryItemPath, slugifyLibraryItemTitle } from './library-slug';

describe('slugifyLibraryItemTitle', () => {
  it('strips a trailing year in parentheses', () => {
    expect(slugifyLibraryItemTitle('Lilo & Stitch (2025)')).toBe('lilo-stitch');
  });

  it('handles non-ascii titles', () => {
    expect(slugifyLibraryItemTitle('Gündi (Legend of Love)')).toBe('gundi-legend-of-love');
  });
});

describe('assignLibrarySlugs', () => {
  it('dedupes duplicate titles with id suffix', () => {
    const map = assignLibrarySlugs([
      { id: '1', title: 'Fight Club' },
      { id: '2', title: 'Fight Club' },
    ]);
    expect(map.get('1')).toBe('fight-club-1');
    expect(map.get('2')).toBe('fight-club-2');
  });

  it('uses bare title slug when unique', () => {
    const map = assignLibrarySlugs([{ id: '9', title: 'Money Heist' }]);
    expect(map.get('9')).toBe('money-heist');
  });
});

describe('libraryItemPath', () => {
  it('omits query when entry index is absent', () => {
    expect(libraryItemPath('money-heist')).toBe('/library/money-heist');
  });

  it('includes entry query when set', () => {
    expect(libraryItemPath('the-last-of-us', 1)).toBe('/library/the-last-of-us?entry=1');
  });
});
