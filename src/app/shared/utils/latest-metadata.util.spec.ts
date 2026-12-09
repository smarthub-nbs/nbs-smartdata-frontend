import { latestPopulatedMetadata } from '@app/shared/utils/latest-metadata.util';

describe('latestPopulatedMetadata', () => {
  it('uses the last record that has a title or description', () => {
    const records = [
      { id: '1', title: 'Older title', description: '' },
      { id: '2', title: '', description: '' },
      { id: '3', title: 'Latest title', description: '' },
    ];

    expect(latestPopulatedMetadata(records)?.id).toBe('3');
  });

  it('falls back to the last record when none have text', () => {
    const records = [
      { id: '1', title: '', description: '' },
      { id: '2', title: '  ', description: '' },
    ];

    expect(latestPopulatedMetadata(records)?.id).toBe('2');
  });

  it('returns undefined for an empty list', () => {
    expect(latestPopulatedMetadata([])).toBeUndefined();
    expect(latestPopulatedMetadata(undefined)).toBeUndefined();
  });
});
