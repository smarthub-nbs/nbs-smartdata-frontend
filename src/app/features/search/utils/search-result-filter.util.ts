import { SmartSearchResult } from '@app/features/search/models/smart-search.model';

export interface SearchResultFilter {
  topicSlug: string;
  year: string;
  region: string;
  publisher: string;
  format: string;
}

export const EMPTY_SEARCH_RESULT_FILTER: SearchResultFilter = {
  topicSlug: '',
  year: '',
  region: '',
  publisher: '',
  format: '',
};

export interface SearchFilterChoice {
  value: string;
  label: string;
}

export interface SearchFilterChoices {
  topics: SearchFilterChoice[];
  years: SearchFilterChoice[];
  regions: SearchFilterChoice[];
  publishers: SearchFilterChoice[];
  formats: SearchFilterChoice[];
}

export function searchFilterChoices(
  results: SmartSearchResult[],
): SearchFilterChoices {
  const topics = new Map<string, string>();
  const years = new Set<string>();
  const regions = new Set<string>();
  const publishers = new Set<string>();
  const formats = new Set<string>();

  for (const { dataset } of results) {
    if (dataset.topicSlug && dataset.topicName) {
      topics.set(dataset.topicSlug, dataset.topicName);
    }
    if (dataset.year != null) {
      years.add(String(dataset.year));
    }
    const region = dataset.region.trim();
    if (region) {
      regions.add(region);
    }
    const publisher = dataset.publisher.trim();
    if (publisher) {
      publishers.add(publisher);
    }
    if (dataset.format) {
      formats.add(dataset.format);
    }
  }

  return {
    topics: toChoices(topics),
    years: [...years]
      .sort((left, right) => Number(right) - Number(left))
      .map((value) => ({ value, label: value })),
    regions: toChoices(regions),
    publishers: toChoices(publishers),
    formats: toChoices(formats),
  };
}

export function filterSearchResults(
  results: SmartSearchResult[],
  filter: SearchResultFilter,
): SmartSearchResult[] {
  return results.filter(({ dataset }) => {
    if (filter.topicSlug && dataset.topicSlug !== filter.topicSlug) {
      return false;
    }
    if (filter.year && String(dataset.year ?? '') !== filter.year) {
      return false;
    }
    if (filter.region && dataset.region !== filter.region) {
      return false;
    }
    if (filter.publisher && dataset.publisher !== filter.publisher) {
      return false;
    }
    if (filter.format && dataset.format !== filter.format) {
      return false;
    }
    return true;
  });
}

function toChoices(
  values: Map<string, string> | Set<string>,
): SearchFilterChoice[] {
  const choices =
    values instanceof Map
      ? [...values].map(([value, label]) => ({ value, label }))
      : [...values].map((value) => ({ value, label: value }));
  return choices.sort((left, right) => left.label.localeCompare(right.label));
}
