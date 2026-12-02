import {
  inferTopic,
  summarizeDatavalues,
  TispDatavalueRow,
} from '@app/features/search/services/tisp-dataset.mapper';

describe('tisp dataset facts', () => {
  it('omits the year when the source row has no time name', () => {
    const row = {
      indicator_name: 'Population size',
      subgroup_name: 'Female',
      area_name: 'Dodoma',
      data_value: 1068614,
      time_name: '',
    } as TispDatavalueRow;

    expect(summarizeDatavalues([row])).toBe(
      'Population size for Female in Dodoma was 1,068,614.',
    );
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
});
