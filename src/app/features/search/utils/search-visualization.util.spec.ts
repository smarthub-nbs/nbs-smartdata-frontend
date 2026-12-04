import { CitedFigure, Dataset } from '@app/features/datasets';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import {
  searchChartSeries,
  searchVisualizationPoints,
} from '@app/features/search/utils/search-visualization.util';

const figure = (value: number, period = '2022'): CitedFigure => ({
  indicator: 'Population size',
  subgroup: '',
  area: 'Dodoma',
  period,
  value,
  sourceLabel: 'TISP census table',
  sourceUrl: 'https://tisp.nbs.go.tz:8000/census/dmdata/',
});

const dataset = (patch: Partial<Dataset>): Dataset =>
  ({
    id: 'ds-1',
    title: 'Population size',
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

const result = (record: Dataset): SmartSearchResult => ({
  dataset: record,
  relevanceScore: 1,
  matchReason: '',
});

describe('searchVisualizationPoints', () => {
  it('plots the cited row and leaves the file count unused', () => {
    const points = searchVisualizationPoints([
      result(
        dataset({
          dataSummary: 'Population in Dodoma was 9 in 2022',
          figures: [figure(3085625)],
        }),
      ),
    ]);

    expect(points).toEqual([
      {
        label: 'Population size',
        value: 3085625,
        context: 'Dodoma · 2022 · TISP census table',
        sourceUrl: 'https://tisp.nbs.go.tz:8000/census/dmdata/',
        indicator: 'Population size',
        unit: '',
        period: '2022',
        area: 'Dodoma',
      },
    ]);
    expect(searchChartSeries(points)).toBeNull();
  });

  it('draws nothing from a sentence that has no cited figure', () => {
    expect(
      searchVisualizationPoints([
        result(
          dataset({
            dataSummary: 'Population in Dodoma was 3,085,625 in 2022',
          }),
        ),
      ]),
    ).toEqual([]);
  });

  it('stops after eight figures', () => {
    const figures = Array.from({ length: 10 }, (_, index) =>
      figure(index + 1, String(2010 + index)),
    );
    expect(
      searchVisualizationPoints([result(dataset({ figures }))]),
    ).toHaveSize(8);
  });

  it('charts only the largest set that shares an indicator, unit, and period', () => {
    const points = searchVisualizationPoints([
      result(
        dataset({
          id: 'people',
          unit: 'persons',
          figures: [
            figure(100, '2022'),
            { ...figure(80, '2022'), area: 'Arusha' },
            { ...figure(40, '2021'), area: 'Mwanza' },
          ],
        }),
      ),
      result(
        dataset({
          id: 'prices',
          unit: '%',
          figures: [
            {
              ...figure(4, '2022'),
              indicator: 'Inflation',
              area: 'Dodoma',
            },
            {
              ...figure(5, '2022'),
              indicator: 'Inflation',
              area: 'Arusha',
            },
            {
              ...figure(6, '2022'),
              indicator: 'Inflation',
              area: 'Mwanza',
            },
          ],
        }),
      ),
      result(
        dataset({
          id: 'blank-unit',
          unit: ' ',
          figures: [
            { ...figure(1, '2022'), area: 'Mbeya' },
            { ...figure(2, '2022'), area: 'Iringa' },
          ],
        }),
      ),
    ]);

    expect(searchChartSeries(points)).toEqual({
      indicator: 'Inflation',
      unit: '%',
      period: '2022',
      points: [
        jasmine.objectContaining({ area: 'Dodoma', value: 4 }),
        jasmine.objectContaining({ area: 'Arusha', value: 5 }),
        jasmine.objectContaining({ area: 'Mwanza', value: 6 }),
      ],
    });
  });

  it('does not chart one figure on its own', () => {
    const points = searchVisualizationPoints([
      result(
        dataset({
          unit: 'persons',
          figures: [figure(10)],
        }),
      ),
    ]);

    expect(searchChartSeries(points)).toBeNull();
  });
});
