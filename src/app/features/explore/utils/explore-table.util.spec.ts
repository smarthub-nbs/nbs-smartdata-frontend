import {
  exploreCsvFile,
  exploreDisplayGrain,
  exploreTablePlaces,
} from '@app/features/explore/utils/explore-table.util';

describe('explore table', () => {
  it('uses the frame grain while figures are still loading', () => {
    expect(exploreDisplayGrain(true, 'region', 'council')).toBe('council');
  });

  it('maps national cards into table rows', () => {
    const rows = exploreTablePlaces({
      census: true,
      overview: true,
      cards: [{ key: 'TZ', label: 'Tanzania', value: 61741120 }],
      places: [],
      regional: [],
    });

    expect(rows).toEqual([
      { region: 'Tanzania', value: 61741120, key: 'TZ' },
    ]);
  });

  it('quotes a place name that contains a comma', () => {
    const file = exploreCsvFile('pop-2022', 'region', 'people', [
      { region: 'Dar es Salaam, Ilala', value: 10 },
    ]);

    expect(file.filename).toBe('pop-2022-region.csv');
    expect(file.text).toBe('Place,people\n"Dar es Salaam, Ilala",10');
  });
});
