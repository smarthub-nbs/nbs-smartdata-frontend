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
      sourceUrl: 'https://tisp.nbs.go.tz:8000/census/dmdata/',
      figures: [
        {
          indicator: 'Population size',
          subgroup: '',
          area: 'Tanzania',
          period: '2022',
          value: 61741120,
          sourceLabel: 'TISP census table',
          sourceUrl: 'https://tisp.nbs.go.tz:8000/census/dmdata/',
        },
      ],
    };

    const merged = mergeSearchDatasets([catalog], [external]);

    expect(merged[0]?.id).toBe('hub-1');
    expect(merged[0]?.dataSummary).toBe(external.dataSummary);
    expect(merged[0]?.figures).toBe(external.figures);
    expect(merged[0]?.sourceUrl).toBeUndefined();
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
