import { ExploreIndicator } from '@app/features/explore/models/explore.model';
import { groupExploreIndicators } from '@app/features/explore/utils/explore-indicator-groups.util';

const indicator = (id: string, name: string): ExploreIndicator => ({
  id,
  name,
  unit: 'count',
  description: '',
  topicSlug: 'population',
  kind: 'time-series',
  overview: [],
  timeSeries: [],
  regional: [],
});

describe('groupExploreIndicators', () => {
  it('groups the same indicator across years', () => {
    const groups = groupExploreIndicators([
      indicator('pop-2022', 'Population size (2022)'),
      indicator('pop-2012', 'Population size (2012)'),
      indicator('housing', 'Housing units — occupied'),
    ]);

    expect(groups.map((group) => group.label)).toEqual([
      'Population size',
      'Housing units',
    ]);
    expect(groups[0].items).toHaveSize(2);
  });
});
