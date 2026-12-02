import { Dataset } from '@app/features/datasets';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import { searchVisualizationPoints } from '@app/features/search/utils/search-visualization.util';

const dataset = (patch: Partial<Dataset>): Dataset =>
  ({
    id: 'ds-1',
    title: 'Population size (2022)',
    description: '',
    topicSlug: 'population',
    topicName: 'Population',
    format: null,
    frequency: null,
    region: '',
    keywords: [],
    publisher: 'NBS',
    updatedAt: null,
    recordCount: 10,
    license: '',
    ...patch,
  }) as Dataset;

const result = (summary: string, record: Dataset): SmartSearchResult => ({
  dataset: { ...record, dataSummary: summary },
  relevanceScore: 1,
  matchReason: '',
});

describe('searchVisualizationPoints', () => {
  it('reads the area, year, and value from a summary sentence', () => {
    const points = searchVisualizationPoints([
      result(
        'Population in Dodoma was 3,085,625 in 2022',
        dataset({}),
      ),
    ]);

    expect(points).toEqual([
      {
        label: 'Population',
        value: 3085625,
        context: 'Dodoma · 2022 · 2022',
      },
    ]);
  });

  it('stops after eight figures', () => {
    const facts = Array.from({ length: 10 }, (_, index) => `Value is ${index + 1}`).join(
      '; ',
    );
    expect(searchVisualizationPoints([result(facts, dataset({}))])).toHaveSize(8);
  });
});
