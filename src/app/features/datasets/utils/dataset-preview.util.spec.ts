import { DatasetFilePreview } from '@app/features/datasets/models/dataset.model';
import {
  placesFromPreview,
  previewColumnLabel,
  previewGeoQuery,
  previewHasNext,
  previewRangeLabel,
  previewTotalPages,
} from '@app/features/datasets/utils/dataset-preview.util';

describe('dataset preview helpers', () => {
  it('pages a preview and labels the visible range', () => {
    expect(previewHasNext(1, 50, 120)).toBeTrue();
    expect(previewTotalPages(1, 50, 120)).toBe(3);
    expect(previewRangeLabel(2, 50, 120)).toBe('51–100 of 120 rows');
    expect(previewRangeLabel(1, 0, 120)).toBe('0 rows');
  });

  it('asks for councils inside the chosen region', () => {
    expect(previewGeoQuery('regions', '01')).toEqual({
      areaLevel: 'LVL5',
      parentCode: '01',
    });
    expect(previewGeoQuery('all', '01')).toEqual({});
  });

  it('builds region options from area columns', () => {
    const preview: DatasetFilePreview = {
      columns: ['area_code', 'area_name'],
      rows: [
        { area_code: '02', area_name: 'Arusha' },
        { area_code: '01', area_name: 'Dodoma' },
        { area_code: '', area_name: 'Missing' },
      ],
      totalRows: 3,
      returnedRows: 3,
      offset: 0,
      limit: 50,
    };

    expect(placesFromPreview(preview).map((place) => place.key)).toEqual([
      '02',
      '01',
    ]);
    expect(previewColumnLabel('data_value')).toBe('Value');
    expect(previewColumnLabel('column_3')).toBe('Column 3');
  });
});
