import { Dataset } from '@app/features/datasets';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import {
  EMPTY_SEARCH_RESULT_FILTER,
  filterSearchResults,
  searchFilterChoices,
} from '@app/features/search/utils/search-result-filter.util';

function result(patch: Partial<Dataset>): SmartSearchResult {
  return {
    relevanceScore: 40,
    matchReason: 'Matched your search',
    dataset: {
      id: patch.id ?? 'ds',
      title: patch.title ?? 'Dataset',
      description: 'Description',
      topicSlug: 'economy',
      topicName: 'Economy',
      format: 'CSV',
      frequency: 'Annual',
      region: 'National',
      keywords: [],
      publisher: 'NBS',
      updatedAt: null,
      recordCount: 1,
      license: 'Open',
      year: 2022,
      ...patch,
    },
  };
}

describe('search result filters', () => {
  const results = [
    result({
      id: 'gdp',
      topicSlug: 'economy',
      topicName: 'Economy',
      year: 2024,
    }),
    result({
      id: 'pop',
      topicSlug: 'population',
      topicName: 'Population',
      region: 'Dodoma',
      publisher: 'Census',
      format: 'JSON',
      year: 2022,
    }),
  ];

  it('builds choices only from values already on the results', () => {
    const choices = searchFilterChoices(results);

    expect(choices.topics).toEqual([
      { value: 'economy', label: 'Economy' },
      { value: 'population', label: 'Population' },
    ]);
    expect(choices.years.map((choice) => choice.value)).toEqual([
      '2024',
      '2022',
    ]);
    expect(choices.regions.map((choice) => choice.value)).toEqual([
      'Dodoma',
      'National',
    ]);
    expect(choices.publishers.map((choice) => choice.value)).toEqual([
      'Census',
      'NBS',
    ]);
    expect(choices.formats.map((choice) => choice.value)).toEqual([
      'CSV',
      'JSON',
    ]);
  });

  it('keeps a result when every selected field matches', () => {
    const filtered = filterSearchResults(results, {
      ...EMPTY_SEARCH_RESULT_FILTER,
      topicSlug: 'population',
      region: 'Dodoma',
      year: '2022',
    });

    expect(filtered.map((item) => item.dataset.id)).toEqual(['pop']);
  });

  it('returns every result when the filter is empty', () => {
    expect(filterSearchResults(results, EMPTY_SEARCH_RESULT_FILTER)).toEqual(
      results,
    );
  });
});
