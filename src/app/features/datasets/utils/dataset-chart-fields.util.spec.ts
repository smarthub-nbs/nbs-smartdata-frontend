import {
  chartRequestParams,
  pickChartFields,
} from '@app/features/datasets/utils/dataset-chart-fields.util';

describe('pickChartFields', () => {
  it('uses the month column for a line chart and a numeric measure', () => {
    const fields = pickChartFields(
      ['region', 'year', 'month', 'rainfall_mm'],
      [
        {
          region: 'Dodoma',
          year: 2020,
          month: 'Jan',
          rainfall_mm: 12.5,
        },
      ],
      'line',
    );

    expect(fields.xField).toBe('month');
    expect(fields.yField).toBe('rainfall_mm');
    expect(
      chartRequestParams('line', fields, {}, undefined)['y_field'],
    ).toBe('rainfall_mm');
  });

  it('returns no fields when the file has no columns', () => {
    expect(pickChartFields([], [], 'bar')).toEqual({
      xField: null,
      yField: null,
    });
  });
});
