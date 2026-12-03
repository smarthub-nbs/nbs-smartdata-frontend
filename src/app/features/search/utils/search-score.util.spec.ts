import { Dataset } from '@app/features/datasets';
import {
  rankSearchResults,
  scoreSearchDataset,
} from '@app/features/search/utils/search-score.util';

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

describe('rankSearchResults', () => {
  const trade: Dataset = {
    ...dataset,
    id: 'catalog-2',
    title: 'Trade index',
    description: 'National trade',
    topicSlug: 'trade',
    topicName: 'Trade',
    region: 'National',
  };

  it('sorts by score and does not call an empty reason a probability', () => {
    const ranked = rankSearchResults(
      [trade, dataset],
      {
        tokens: ['population', 'dodoma', 'trade'],
        regions: ['Dodoma'],
        topics: ['population'],
        years: [2022],
      },
      'population dodoma 2022',
    );

    expect(ranked.map((result) => result.dataset.id)).toEqual([
      'catalog-1',
      'catalog-2',
    ]);
    expect(ranked[0]?.relevanceScore).toBeGreaterThan(
      ranked[1]?.relevanceScore ?? 0,
    );
    expect(ranked[1]?.matchReason).toBe('Matched your search');
    expect(ranked.some((result) => result.matchReason.includes('%'))).toBe(
      false,
    );
  });
});
