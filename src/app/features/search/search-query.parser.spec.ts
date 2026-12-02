import { parseSearchQuery } from '@app/features/search/search-query.parser';

describe('parseSearchQuery', () => {
  it('reads the region, topic, and year from a catalog question', () => {
    const parsed = parseSearchQuery('population in dodoma 2022');

    expect(parsed.regions).toContain('Dodoma');
    expect(parsed.topics).toContain('population');
    expect(parsed.years).toEqual([2022]);
  });
});
