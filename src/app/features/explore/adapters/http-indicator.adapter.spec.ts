import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { HttpIndicatorAdapter } from '@app/features/explore/adapters/http-indicator.adapter';
import { ExploreIndicator } from '@app/features/explore/models/explore.model';

describe('HttpIndicatorAdapter', () => {
  let adapter: HttpIndicatorAdapter;
  let api: jasmine.SpyObj<Pick<ApiService, 'get'>>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', ['get']);
    api.get.and.returnValue(of([]));

    TestBed.configureTestingModule({
      providers: [HttpIndicatorAdapter, { provide: ApiService, useValue: api }],
    });

    adapter = TestBed.inject(HttpIndicatorAdapter);
  });

  function firstListed(): ExploreIndicator {
    const found: ExploreIndicator[] = [];
    adapter.list().subscribe((indicators) => found.push(...indicators));
    const indicator = found[0];
    if (!indicator) {
      throw new Error('expected a listed indicator');
    }
    return indicator;
  }

  function loadedFigure(indicator: ExploreIndicator): ExploreIndicator | null {
    const found: (ExploreIndicator | null)[] = [];
    adapter.loadFigure(indicator).subscribe((loaded) => found.push(loaded));
    return found[0] ?? null;
  }

  it('loads dataset details because the catalog list has no files', () => {
    api.get.and.callFake(((url: string) => {
      if (url === '/v1/dataset/') {
        return of([
          {
            id: 'dataset-1',
            slug: 'population-size-2022',
            status: 'published',
            category: { id: 'cat-1', name: 'Census', slug: 'census' },
          },
        ]);
      }

      if (url === '/v1/dataset/dataset-1/') {
        return of({
          id: 'dataset-1',
          slug: 'population-size-2022',
          category: { id: 'cat-1', name: 'Census', slug: 'census' },
          metadata: [
            {
              id: 'meta-1',
              title: 'Population size 2022',
              description: 'Census population',
              region: 'Tanzania',
            },
          ],
          versions: [
            {
              version_number: 1,
              files: [
                {
                  id: 'file-1',
                  filename: 'population-size-2022.json',
                  file_format: 'json',
                  is_primary: true,
                  is_safe: true,
                  validation_status: 'validated',
                },
              ],
            },
          ],
        });
      }

      if (url.includes('/data/')) {
        return of({
          columns: [
            'indicator_name',
            'area_name',
            'area_code',
            'time_name',
            'data_value',
          ],
          rows: [
            {
              indicator_name: 'Population size',
              area_name: 'Tanzania',
              area_code: 'TZ',
              time_name: '2022',
              data_value: 61741120,
            },
            {
              indicator_name: 'Population size',
              area_name: 'Dodoma',
              area_code: 'DOD',
              time_name: '2022',
              data_value: 3085625,
            },
          ],
        });
      }

      return of({
        series: [
          {
            name: 'sum of data_value',
            points: [
              {
                label: 'Tanzania',
                x: 'Tanzania',
                y: 61741120,
                value: 61741120,
                count: 1,
              },
            ],
          },
        ],
      });
    }) as ApiService['get']);

    const listed = firstListed();

    expect(api.get).toHaveBeenCalledWith('/v1/dataset/dataset-1/');
    expect(api.get).not.toHaveBeenCalledWith(
      '/v1/dataset/files/file-1/chart/',
      jasmine.anything(),
    );
    expect(listed.figure).toBe('pending');
    expect(listed.name).toBe('Population size 2022');

    const loaded = loadedFigure(listed);

    expect(api.get).toHaveBeenCalledWith('/v1/dataset/files/file-1/chart/', {
      chart_type: 'line',
      x_field: 'area_name',
      metric: 'sum',
      limit: '24',
      y_field: 'data_value',
      sort: 'desc',
    });
    expect(api.get).toHaveBeenCalledWith('/v1/dataset/files/file-1/chart/', {
      chart_type: 'bar',
      x_field: 'area_name',
      metric: 'sum',
      limit: '12',
      sort: 'desc',
      y_field: 'data_value',
    });
    expect(loaded?.name).toBe('Population size 2022');
    expect(loaded?.figure).toBe('ready');
  });

  it('loads census geography as national cards plus region ranking', () => {
    api.get.and.callFake(((url: string, params?: Record<string, string>) => {
      if (url === '/v1/dataset/') {
        return of([
          {
            id: 'dataset-1',
            slug: 'population-size-2022',
            status: 'published',
            category: { id: 'cat-1', name: 'Census', slug: 'census' },
          },
        ]);
      }

      if (url === '/v1/dataset/dataset-1/') {
        return of({
          id: 'dataset-1',
          slug: 'population-size-2022',
          category: { id: 'cat-1', name: 'Census', slug: 'census' },
          metadata: [
            {
              id: 'meta-1',
              title: 'Population size 2022',
              description: 'Census population',
              region: 'Tanzania',
            },
          ],
          versions: [
            {
              version_number: 1,
              files: [
                {
                  id: 'file-1',
                  filename: 'population-size-2022.json',
                  file_format: 'json',
                  is_primary: true,
                  is_safe: true,
                  validation_status: 'validated',
                },
              ],
            },
          ],
        });
      }

      if (url.includes('/data/')) {
        return of({
          columns: ['area_name', 'area_code', 'area_level', 'data_value'],
          rows: [
            {
              area_name: 'Tanzania',
              area_code: 'TZ',
              area_level: 'LVL1',
              data_value: 61741120,
            },
          ],
        });
      }

      if (params?.['area_level'] === 'LVL1,LVL2') {
        return of({
          series: [
            {
              name: 'sum of data_value',
              points: [
                {
                  label: 'Tanzania',
                  x: 'Tanzania',
                  y: 61741120,
                  value: 61741120,
                  count: 1,
                  key: 'TZ',
                },
              ],
            },
          ],
        });
      }

      return of({
        series: [
          {
            name: 'sum of data_value',
            points: [
              {
                label: 'Dodoma',
                x: 'Dodoma',
                y: 3085625,
                value: 3085625,
                count: 1,
                key: '1',
              },
            ],
          },
        ],
      });
    }) as ApiService['get']);

    const listed = firstListed();
    expect(api.get).not.toHaveBeenCalledWith(
      '/v1/dataset/files/file-1/data/',
      jasmine.anything(),
    );

    const indicator = loadedFigure(listed);

    expect(api.get).toHaveBeenCalledWith('/v1/dataset/files/file-1/data/', {
      offset: '0',
      limit: '100',
    });
    expect(indicator?.kind).toBe('census-geo');
    expect(indicator?.yField).toBe('data_value');
    expect(indicator?.overview).toEqual([]);
    expect(indicator?.regional).toEqual([]);
  });

  it('loads one geographic grain for census place charts', () => {
    api.get.and.returnValue(
      of({
        series: [
          {
            name: 'sum of datavalue',
            points: [
              {
                label: 'Tanzania',
                x: 'Tanzania',
                y: 23058933,
                value: 23058933,
                count: 1,
                key: 'TZ',
              },
              {
                label: 'Mainland',
                x: 'Mainland',
                y: 22386041,
                value: 22386041,
                count: 1,
                key: 'TZMAIN',
              },
            ],
          },
        ],
      }),
    );

    let rows: { region: string; key?: string }[] = [];
    adapter
      .getPlaces('file-1', {
        xField: 'area_name',
        yField: 'datavalue',
        metric: 'sum',
        keyField: 'area_code',
        areaLevel: 'LVL1,LVL2',
        limit: 12,
      })
      .subscribe((places) => {
        rows = places;
      });

    expect(api.get).toHaveBeenCalledWith('/v1/dataset/files/file-1/chart/', {
      chart_type: 'bar',
      x_field: 'area_name',
      y_field: 'datavalue',
      metric: 'sum',
      key_field: 'area_code',
      area_level: 'LVL1,LVL2',
      limit: '12',
      sort: 'desc',
    });
    expect(rows.map((row) => row.key)).toEqual(['TZ', 'TZMAIN']);
  });

  it('returns an empty list when listed datasets have no files', () => {
    api.get.and.callFake(((url: string) => {
      if (url === '/v1/dataset/') {
        return of([{ id: 'dataset-1', slug: 'empty', category: null }]);
      }
      return of({
        id: 'dataset-1',
        slug: 'empty',
        category: null,
        versions: [],
      });
    }) as ApiService['get']);

    let count = -1;
    adapter.list().subscribe((indicators) => {
      count = indicators.length;
    });

    expect(count).toBe(0);
  });

  it('cites every period on the file when metadata has no unit', () => {
    api.get.and.callFake(((url: string, params?: Record<string, string>) => {
      if (url === '/v1/dataset/') {
        return of([
          {
            id: 'dataset-1',
            slug: 'population-size',
            status: 'published',
            category: { id: 'cat-1', name: 'Census', slug: 'census' },
          },
        ]);
      }
      if (url === '/v1/dataset/dataset-1/') {
        return of({
          id: 'dataset-1',
          slug: 'population-size',
          category: { id: 'cat-1', name: 'Census', slug: 'census' },
          metadata: [
            {
              id: 'meta-1',
              title: 'Population size',
              description: 'Census population',
            },
          ],
          versions: [
            {
              version_number: 1,
              files: [
                {
                  id: 'file-1',
                  filename: 'population.json',
                  file_format: 'json',
                  is_primary: true,
                  is_safe: true,
                  validation_status: 'validated',
                },
              ],
            },
          ],
        });
      }
      if (url.includes('/data/')) {
        return of({
          columns: [
            'indicator_name',
            'area_name',
            'area_level',
            'time_name',
            'data_value',
          ],
          rows: [
            {
              indicator_name: 'Population size',
              area_name: 'Tanzania',
              time_name: '2022',
              data_value: 1,
            },
          ],
          total_rows: 150,
        });
      }
      if (params?.['metric'] === 'count') {
        const field = params['x_field'];
        const labels =
          field === 'time_name'
            ? ['2012', '2022']
            : field === 'area_name'
              ? ['Tanzania', 'Dodoma']
              : ['Population size'];
        return of({
          point_count: labels.length,
          series: [{ points: labels.map((label) => ({ label })) }],
        });
      }
      return of({ series: [{ points: [] }] });
    }) as ApiService['get']);

    const indicator = loadedFigure(firstListed());

    expect(indicator?.citationFacts).toEqual({
      indicator: 'Population size',
      periods: ['2012', '2022'],
    });
    expect(indicator?.measureUnit).toBe('');
  });

  it('cites a time series from the periods already on the chart', () => {
    api.get.and.callFake(((url: string) => {
      if (url === '/v1/dataset/') {
        return of([
          {
            id: 'rain-1',
            slug: 'rainfall',
            status: 'published',
            category: { id: 'cat-1', name: 'Climate', slug: 'climate' },
          },
        ]);
      }
      if (url === '/v1/dataset/rain-1/') {
        return of({
          id: 'rain-1',
          slug: 'rainfall',
          category: { id: 'cat-1', name: 'Climate', slug: 'climate' },
          metadata: [
            {
              id: 'meta-1',
              title: 'Rainfall',
              description: 'Monthly rainfall',
              region: 'Dodoma',
              unit: 'mm',
              revision: 'final',
            },
          ],
          versions: [
            {
              version_number: 1,
              files: [
                {
                  id: 'file-rain',
                  filename: 'rainfall.csv',
                  file_format: 'csv',
                  is_primary: true,
                  is_safe: true,
                  validation_status: 'validated',
                },
              ],
            },
          ],
        });
      }
      if (url.includes('/data/')) {
        return of({
          columns: ['year', 'rainfall_mm'],
          rows: [
            { year: '2022', rainfall_mm: 800 },
            { year: '2023', rainfall_mm: 820 },
          ],
        });
      }
      if (url.includes('/chart/')) {
        return of({
          series: [
            {
              name: 'sum of rainfall_mm',
              points: [
                { label: '2022', x: '2022', y: 800, value: 800, count: 1 },
                { label: '2023', x: '2023', y: 820, value: 820, count: 1 },
              ],
            },
          ],
        });
      }
      return of({ series: [{ points: [] }] });
    }) as ApiService['get']);

    const indicator = loadedFigure(firstListed());

    expect(indicator?.kind).toBe('time-series');
    expect(indicator?.citationFacts).toEqual({
      indicator: 'Rainfall',
      periods: ['2022', '2023'],
    });
    expect(indicator?.measureUnit).toBe('mm');
    expect(indicator?.revision).toBe('final');
    expect(api.get).not.toHaveBeenCalledWith(
      jasmine.stringMatching(/distinct/),
      jasmine.anything(),
    );
  });

  it('does not preview a file marked unsafe', () => {
    api.get.and.callFake(((url: string) => {
      if (url === '/v1/dataset/') {
        return of([
          {
            id: 'dataset-1',
            slug: 'unsafe-only',
            status: 'published',
            category: null,
          },
        ]);
      }
      if (url === '/v1/dataset/dataset-1/') {
        return of({
          id: 'dataset-1',
          slug: 'unsafe-only',
          category: null,
          metadata: [],
          versions: [
            {
              version_number: 1,
              files: [
                {
                  id: 'unsafe-file',
                  filename: 'unsafe.csv',
                  file_format: 'csv',
                  is_primary: true,
                  is_safe: false,
                },
              ],
            },
          ],
        });
      }
      return of({});
    }) as ApiService['get']);

    let indicators: ExploreIndicator[] = [];
    adapter.list().subscribe((loaded) => {
      indicators = loaded;
    });

    expect(indicators).toEqual([]);
    expect(api.get).not.toHaveBeenCalledWith(
      '/v1/dataset/files/unsafe-file/data/',
      jasmine.anything(),
    );
  });

  it('previews the safe file when the primary file is unsafe', () => {
    api.get.and.callFake(((url: string) => {
      if (url === '/v1/dataset/') {
        return of([
          {
            id: 'dataset-1',
            slug: 'mixed-safety',
            status: 'published',
            category: null,
          },
        ]);
      }
      if (url === '/v1/dataset/dataset-1/') {
        return of({
          id: 'dataset-1',
          slug: 'mixed-safety',
          category: null,
          metadata: [],
          versions: [
            {
              version_number: 1,
              files: [
                {
                  id: 'unsafe-file',
                  filename: 'unsafe.csv',
                  file_format: 'csv',
                  is_primary: true,
                  is_safe: false,
                },
                {
                  id: 'safe-file',
                  filename: 'safe.csv',
                  file_format: 'csv',
                  is_primary: false,
                  is_safe: true,
                  validation_status: 'validated',
                },
              ],
            },
          ],
        });
      }
      if (url.includes('/data/')) {
        return of({ columns: [], rows: [] });
      }
      return of({ series: [] });
    }) as ApiService['get']);

    const listed = firstListed();

    expect(listed.fileId).toBe('safe-file');
    expect(api.get).not.toHaveBeenCalledWith(
      '/v1/dataset/files/safe-file/data/',
      jasmine.anything(),
    );

    loadedFigure(listed);

    expect(api.get).toHaveBeenCalledWith('/v1/dataset/files/safe-file/data/', {
      offset: '0',
      limit: '100',
    });
    expect(api.get).not.toHaveBeenCalledWith(
      '/v1/dataset/files/unsafe-file/data/',
      jasmine.anything(),
    );
  });

  it('uses the finite latest version and ignores an older eligible file', () => {
    api.get.and.callFake(((url: string) => {
      if (url === '/v1/dataset/') {
        return of([
          {
            id: 'dataset-1',
            slug: 'versioned',
            status: 'published',
            category: null,
          },
        ]);
      }
      if (url === '/v1/dataset/dataset-1/') {
        return of({
          id: 'dataset-1',
          slug: 'versioned',
          category: null,
          metadata: [],
          versions: [
            {
              version_number: 'not-a-version',
              files: [
                {
                  id: 'bad-file',
                  filename: 'bad.csv',
                  file_format: 'csv',
                  is_primary: true,
                  is_safe: true,
                  validation_status: 'validated',
                },
              ],
            },
            {
              version_number: 1,
              files: [
                {
                  id: 'older-file',
                  filename: 'older.csv',
                  file_format: 'csv',
                  is_primary: true,
                  is_safe: true,
                  validation_status: 'validated',
                },
              ],
            },
            {
              version_number: 2,
              files: [
                {
                  id: 'latest-file',
                  filename: 'latest.csv',
                  file_format: 'csv',
                  is_primary: true,
                  is_safe: false,
                  validation_status: 'rejected',
                },
              ],
            },
          ],
        });
      }
      return of({});
    }) as ApiService['get']);

    let indicators: ExploreIndicator[] = [];
    adapter.list().subscribe((loaded) => {
      indicators = loaded;
    });

    expect(indicators).toEqual([]);
    expect(api.get).not.toHaveBeenCalledWith(
      '/v1/dataset/files/older-file/data/',
      jasmine.anything(),
    );
    expect(api.get).not.toHaveBeenCalledWith(
      '/v1/dataset/files/bad-file/data/',
      jasmine.anything(),
    );
  });
});
