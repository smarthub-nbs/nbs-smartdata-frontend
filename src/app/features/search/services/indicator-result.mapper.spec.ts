import {
  inferTopic,
  mapCensusRow,
  mapIndicatorRow,
  summarizeDatavalues,
  TispCensusRow,
  TispDatavalueRow,
  TispFilterPaneRow,
} from '@app/features/search/services/indicator-result.mapper';

describe('tisp dataset facts', () => {
  it('omits a figure when the source row has no period', () => {
    const row = {
      indicator_name: 'Population size',
      subgroup_name: 'Female',
      area_name: 'Dodoma',
      data_value: 1068614,
      time_name: '',
    } as TispDatavalueRow;

    expect(summarizeDatavalues([row])).toBe('');
  });

  it('keeps the year when the source row has one', () => {
    const row = {
      indicator_name: 'Population size',
      area_name: 'Dodoma',
      data_value: 3085625,
      time_name: '2022',
    } as TispDatavalueRow;

    expect(summarizeDatavalues([row])).toBe(
      'Population size in Dodoma was 3,085,625 in 2022.',
    );
  });

  it('maps literacy wording to education', () => {
    expect(inferTopic('Literacy rate').slug).toBe('education');
  });

  it('keeps the census area and does not invent an update date', () => {
    const row = {
      data_value: 3085625,
      area_name: 'Mainland',
      area_code: 'TZMAIN',
      area_level: 'LVL1',
      area_tag: 0,
      time_name: '2022',
      parent_code: null,
      indicator_name: 'Population size',
    } as TispCensusRow;

    const dataset = mapCensusRow(row, 'https://tisp.nbs.go.tz:8000');

    expect(dataset.region).toBe('');
    expect(dataset.figures).toEqual([
      {
        indicator: 'Population size',
        subgroup: '',
        area: 'Mainland',
        period: '2022',
        value: 3085625,
        sourceLabel: 'TISP census table',
        sourceUrl: 'https://tisp.nbs.go.tz:8000/census/dmdata/',
      },
    ]);
    expect(dataset.updatedAt).toBeNull();
    expect(dataset.frequency).toBeNull();
    expect(dataset.format).toBeNull();
    expect(dataset.keywords).toEqual(['Population size', 'Mainland', '2022']);
    expect(dataset.topicName).toBe('Official statistics');
  });

  it('keeps the sector the API sent and does not invent a place or format', () => {
    const row = {
      indicatorkey: 10,
      timeperiodkey: 20,
      timeperiod_name: 'Annual',
      sectorkey: 1,
      sector_name: 'Social statistics',
      subsectorkey: 2,
      subsector_name: 'Population',
      indicator_name: 'Population size',
      tag: 2,
    } as TispFilterPaneRow;

    const dataset = mapIndicatorRow(
      row,
      null,
      [],
      'https://tisp.nbs.go.tz:8000',
    );

    expect(dataset.topicName).toBe('Social statistics');
    expect(dataset.topicSlug).toBe('social-statistics');
    expect(dataset.format).toBeNull();
    expect(dataset.region).toBe('');
    expect(dataset.description).toBe('');
  });
});
