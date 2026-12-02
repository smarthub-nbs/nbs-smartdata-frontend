import {
  censusCitationFacts,
  citationFactsFromDistinct,
  seriesCitation,
} from '@app/shared/citation/series-citation.util';

describe('series citation', () => {
  const columns = ['indicator_name', 'area_name', 'time_name', 'data_value'];

  it('reads one indicator and the periods that are on the rows', () => {
    expect(
      censusCitationFacts(columns, [
        {
          indicator_name: 'Population size',
          area_name: 'Tanzania',
          time_name: '2012',
          data_value: 1,
        },
        {
          indicator_name: 'Population size',
          area_name: 'Dodoma',
          time_name: '2022',
          data_value: 2,
        },
      ]),
    ).toEqual({
      indicator: 'Population size',
      periods: ['2012', '2022'],
    });
  });

  it('returns nothing when the rows are more than one indicator', () => {
    expect(
      censusCitationFacts(columns, [
        {
          indicator_name: 'Population size',
          area_name: 'Tanzania',
          time_name: '2022',
          data_value: 1,
        },
        {
          indicator_name: 'Households',
          area_name: 'Tanzania',
          time_name: '2022',
          data_value: 2,
        },
      ]),
    ).toBeNull();
  });

  it('keeps periods that a 100-row page would miss and rejects a truncated field', () => {
    expect(
      citationFactsFromDistinct({
        indicators: { labels: ['Population size'], pointCount: 1 },
        periods: { labels: ['2012', '2022'], pointCount: 2 },
        areas: { labels: ['Tanzania'], pointCount: 1 },
      }),
    ).toEqual({
      indicator: 'Population size',
      periods: ['2012', '2022'],
    });

    expect(
      citationFactsFromDistinct({
        indicators: { labels: ['Population size'], pointCount: 200 },
        periods: { labels: ['2022'], pointCount: 1 },
        areas: { labels: ['Tanzania'], pointCount: 1 },
      }),
    ).toBeNull();

    expect(
      citationFactsFromDistinct({
        indicators: { labels: ['Population size'], pointCount: 1 },
        periods: { labels: ['2012', '2022'], pointCount: 2 },
        areas: { labels: ['Arusha'], pointCount: 200 },
      }),
    ).toEqual({
      indicator: 'Population size',
      periods: ['2012', '2022'],
    });
  });

  it('returns nothing for mixed indicators, a missing field, or an empty file', () => {
    expect(
      citationFactsFromDistinct({
        indicators: {
          labels: ['Population size', 'Households'],
          pointCount: 2,
        },
        periods: { labels: ['2022'], pointCount: 1 },
        areas: { labels: ['Tanzania'], pointCount: 1 },
      }),
    ).toBeNull();

    expect(
      citationFactsFromDistinct({
        indicators: null,
        periods: { labels: ['2022'], pointCount: 1 },
        areas: { labels: ['Tanzania'], pointCount: 1 },
      }),
    ).toBeNull();

    expect(
      citationFactsFromDistinct({
        indicators: { labels: ['(blank)'], pointCount: 1 },
        periods: { labels: [], pointCount: 0 },
        areas: { labels: [], pointCount: 0 },
      }),
    ).toBeNull();
  });

  it('includes a recorded unit and revision and leaves them off otherwise', () => {
    expect(
      seriesCitation({
        indicator: 'Population size',
        area: 'Tanzania',
        periods: ['2022'],
        sourceLabel: 'Population size (2022)',
        sourceUrl: '/datasets/ds-1',
        unit: 'persons',
        revision: 'final',
      })?.line,
    ).toBe(
      'Population size · persons · Tanzania · 2022 · final · Population size (2022)',
    );

    expect(
      seriesCitation({
        indicator: 'Population size',
        area: 'Tanzania',
        periods: ['2022'],
        sourceLabel: 'Population size (2022)',
        sourceUrl: '/datasets/ds-1',
        unit: '',
        revision: 'published',
      })?.line,
    ).toBe('Population size · Tanzania · 2022 · Population size (2022)');
  });
});
