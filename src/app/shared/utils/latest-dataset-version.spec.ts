import { latestDatasetVersion } from '@app/shared/utils/latest-dataset-version';

describe('latestDatasetVersion', () => {
  it('keeps the highest finite version and ignores a non-numeric one', () => {
    const selected = latestDatasetVersion([
      { version_number: 'not-a-version', id: 'bad' },
      { version_number: 2, id: 'current' },
      { version_number: '1.0', id: 'older' },
    ]);

    expect(selected?.id).toBe('current');
  });

  it('uses the later version when the numbers tie', () => {
    const selected = latestDatasetVersion([
      { version_number: 2, id: 'first' },
      { version_number: '2', id: 'second' },
    ]);

    expect(selected?.id).toBe('second');
  });

  it('uses the last version only when none of the numbers are finite', () => {
    expect(
      latestDatasetVersion([
        { version_number: 'nope', id: 'first' },
        { version_number: 'also-nope', id: 'last' },
      ])?.id,
    ).toBe('last');
    expect(latestDatasetVersion([])).toBeNull();
    expect(latestDatasetVersion(undefined)).toBeNull();
  });
});
