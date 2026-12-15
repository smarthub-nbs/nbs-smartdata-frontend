import {
  comparisonAxisTitles,
  comparisonSeries,
} from '@app/shared/geo/regional-chart.util';

describe('comparisonSeries', () => {
  it('orders places by value and names the value axis', () => {
    const series = comparisonSeries([
      { region: 'Arusha', value: 10 },
      { region: 'Dodoma', value: 30 },
    ]);

    expect(series.labels).toEqual(['Dodoma', 'Arusha']);
    expect(series.values).toEqual([30, 10]);
    expect(comparisonAxisTitles(false, 'people').x).toBe('people');
    expect(comparisonAxisTitles(true, 'people').y).toBe('people');
  });
});
