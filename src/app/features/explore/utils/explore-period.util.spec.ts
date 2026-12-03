import { ExploreIndicator } from '@app/features/explore/models/explore.model';
import {
  trendForPeriod,
  trendPeriods,
} from '@app/features/explore/utils/explore-period.util';

const indicator: ExploreIndicator = {
  id: 'growth',
  name: 'Population growth rate',
  unit: '%',
  description: 'Annual rate',
  topicSlug: 'population',
  kind: 'time-series',
  overview: [],
  citationFacts: {
    indicator: 'Population growth rate',
    periods: ['2018', '2019'],
  },
  timeSeries: [
    { label: '2018', value: 2.9 },
    { label: '2019', value: 3 },
  ],
  regional: [{ region: 'Dodoma', value: 3.4 }],
};

describe('explore period filter', () => {
  it('lists the period labels already on the series', () => {
    expect(trendPeriods(indicator)).toEqual(['2018', '2019']);
  });

  it('keeps the full series when no period is selected', () => {
    expect(trendForPeriod(indicator, '')).toBe(indicator);
  });

  it('limits the trend and its citation to the selected period', () => {
    const trend = trendForPeriod(indicator, '2019');

    expect(trend.timeSeries).toEqual([{ label: '2019', value: 3 }]);
    expect(trend.citationFacts?.periods).toEqual(['2019']);
    expect(trend.regional).toEqual(indicator.regional);
  });
});
