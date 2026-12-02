import {
  censusCitationFacts,
  seriesCitation,
} from '@app/features/search/utils/series-citation.util';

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
