import { Dataset } from '@app/features/datasets';
import { scoreSearchDataset } from '@app/features/search/utils/search-score.util';

const dataset: Dataset = {
  id: 'catalog-1',
  title: 'Population size',
  description: 'Dodoma 2022',
  topicSlug: 'population',
  topicName: 'Population',
  format: null,
  frequency: null,
  region: 'Dodoma',
  keywords: [],
  publisher: 'NBS',
  updatedAt: null,
  recordCount: 1,
  license: '',
};

describe('scoreSearchDataset', () => {
  it('names the region when the parsed place matches the dataset', () => {
    const scored = scoreSearchDataset(
      dataset,
      {
        tokens: ['population', 'dodoma'],
        regions: ['Dodoma'],
        topics: ['population'],
        years: [2022],
      },
      'population dodoma 2022',
    );

    expect(scored.reasons).toContain('Region: Dodoma');
    expect(scored.reasons).toContain('Topic: Population');
    expect(scored.score).toBeGreaterThan(25);
  });
});
