import {
  TAXONOMY_KIND_COPY,
  filterNamedItems,
  hasDuplicateName,
} from '@app/features/admin/utils/taxonomy-kind.util';

describe('taxonomy-kind.util', () => {
  const items = [
    { id: '1', name: 'Population' },
    { id: '2', name: 'Education' },
  ];

  it('uses everyday labels instead of taxonomy jargon', () => {
    expect(TAXONOMY_KIND_COPY.category.tab).toBe('Topics');
    expect(TAXONOMY_KIND_COPY.region.tab).toBe('Places');
  });

  it('filters items by name', () => {
    expect(filterNamedItems(items, 'pop').map((item) => item.id)).toEqual([
      '1',
    ]);
    expect(filterNamedItems(items, '  ').length).toBe(2);
  });

  it('detects duplicate names, ignoring the item being edited', () => {
    expect(hasDuplicateName(items, 'population')).toBeTrue();
    expect(hasDuplicateName(items, 'Population', '1')).toBeFalse();
    expect(hasDuplicateName(items, 'Health')).toBeFalse();
  });
});
