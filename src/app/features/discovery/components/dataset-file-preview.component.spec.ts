import { previewColumnLabel } from '@app/features/discovery/components/dataset-file-preview.component';

describe('previewColumnLabel', () => {
  it('labels TISP fields for the table heading', () => {
    expect(previewColumnLabel('indicator_name')).toBe('Indicator');
    expect(previewColumnLabel('geo_parent_code')).toBe('Parent area');
    expect(previewColumnLabel('time_name')).toBe('Year');
    expect(previewColumnLabel('datavalue')).toBe('Value');
  });

  it('labels a generic column and an unknown field', () => {
    expect(previewColumnLabel('column_3')).toBe('Column 3');
    expect(previewColumnLabel('source_mda')).toBe('Source Mda');
  });
});
