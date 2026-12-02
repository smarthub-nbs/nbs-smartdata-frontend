import { Dataset } from '@app/features/datasets';
import { mergeSearchDatasets } from '@app/features/search/utils/search-merge.util';
import { recommendationScore } from '@app/features/search/utils/search-score.util';

const base = {
  description: '',
  topicName: 'Population',
  format: null,
  frequency: null,
  region: 'National',
  keywords: ['population'],
  publisher: 'NBS',
  updatedAt: null,
  recordCount: 1,
  license: '',
} satisfies Omit<Dataset, 'id' | 'title' | 'topicSlug'>;

describe('mergeSearchDatasets', () => {
  it('keeps the catalog row and copies the indicator summary', () => {
    const catalog: Dataset = {
      ...base,
      id: 'hub-1',
      title: 'Population size in Tanzania (2022)',
      topicSlug: 'population',
    };
    const external: Dataset = {
      ...base,
      id: 'external-tisp-census-population-tz-2022',
      title: 'Population size in Tanzania (2022)',
      topicSlug: 'population',
      dataSummary: 'Population size in Tanzania was 61,741,120 in 2022.',
    };

    const merged = mergeSearchDatasets([catalog], [external]);

    expect(merged[0]?.id).toBe('hub-1');
    expect(merged[0]?.dataSummary).toBe(external.dataSummary);
  });

  it('scores a dataset on the same topic above one that only shares a region', () => {
    const source: Dataset = {
      ...base,
      id: 'source',
      title: 'Population',
      topicSlug: 'population',
    };
    const sameTopic: Dataset = {
      ...base,
      id: 'same',
      title: 'Housing',
      topicSlug: 'population',
      region: 'Dodoma',
      keywords: [],
    };

    expect(recommendationScore(source, sameTopic)).toBe(50);
  });
});
