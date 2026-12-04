import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import {
  DatasetChartPoint,
  DatasetChartPreview,
  DatasetFilePreview,
  DatasetIndexingStatus,
  DatasetPreviewSnapshot,
  DatasetUpdateRecord,
} from '@app/features/datasets/models/dataset.model';
import { loadSeriesCitationFacts } from '@app/shared/citation/load-series-citation-facts';
import {
  OVERVIEW_FRAME,
  displayAreaName,
  geoChartQuery,
  hasCensusGeography,
  sortOverviewCards,
  yFieldName,
} from '@app/shared/geo/census-geo.util';
import {
  ChartFieldSelection,
  chartRequestParams,
  pickChartFields,
} from '@app/features/datasets/utils/dataset-chart-fields.util';

type PreviewCell = string | number | boolean | null;

interface BackendFileDataResponse {
  file_id: string;
  filename: string;
  file_format: string;
  columns?: string[];
  rows?: Record<string, PreviewCell>[];
  document?: {
    page_count?: number;
    pages?: {
      page_number: number;
      text: string;
    }[];
  };
  offset: number;
  limit: number;
  returned_rows: number;
  total_rows: number | null;
}

export interface FilePreviewQuery {
  limit?: number;
  offset?: number;
  areaLevel?: string;
  parentCode?: string;
}

interface FileChartOptions {
  chartType?: 'line' | 'bar';
  sort?: 'asc' | 'desc';
  limit?: number;
  groupBy?: string;
  metric?: string;
  xField?: string;
  yField?: string;
  areaLevel?: string;
  parentCode?: string;
  areaCodePrefix?: string;
  keyField?: string;
}

interface BackendStatusHistory {
  dataset?: string | { id: string };
  old_status: string;
  new_status: string;
  reason: string;
  changed_at: string;
}

interface BackendIndexingStatus {
  dataset?: string | { id: string };
  status: string;
  indexed_at: string;
  details: string;
}

interface BackendChartPoint {
  label?: string | number | null;
  x?: string | number | null;
  y?: string | number | null;
  value?: string | number | null;
  key?: string | number | null;
}

interface BackendChartSeries {
  name?: string;
  points: BackendChartPoint[];
}

interface BackendChartResponse {
  chart_type?: string;
  series: BackendChartSeries[];
}

@Injectable({ providedIn: 'root' })
export class DatasetEnrichmentService {
  private readonly api = inject(ApiService);

  getFilePreview(
    fileId: string,
    query: FilePreviewQuery = {},
  ): Observable<DatasetFilePreview> {
    const params: Record<string, string> = {
      offset: String(query.offset ?? 0),
      limit: String(query.limit ?? 10),
    };
    if (query.areaLevel) {
      params['area_level'] = query.areaLevel;
    }
    if (query.parentCode) {
      params['parent_code'] = query.parentCode;
    }
    return this.api
      .get<BackendFileDataResponse>(`/v1/dataset/files/${fileId}/data/`, params)
      .pipe(map((response) => this.toFilePreview(response)));
  }

  getFileChart(
    fileId: string,
    options: FileChartOptions = {},
  ): Observable<DatasetChartPreview> {
    const chartType = options.chartType ?? 'line';

    return this.resolveChartFields(fileId, chartType, options).pipe(
      switchMap((fields) => {
        if (!fields.xField) {
          return of({
            chartType,
            label: 'Trend',
            points: [],
          } satisfies DatasetChartPreview);
        }

        const areaLevel = options.areaLevel ?? fields.areaLevel;
        return this.api
          .get<BackendChartResponse>(
            `/v1/dataset/files/${fileId}/chart/`,
            chartRequestParams(chartType, fields, options, areaLevel),
          )
          .pipe(map((response) => this.toChartPreview(response, chartType)));
      }),
    );
  }

  getPreviewSnapshot(fileId: string): Observable<DatasetPreviewSnapshot> {
    return forkJoin({
      preview: this.getFilePreview(fileId, { limit: 1 }),
      facts: loadSeriesCitationFacts(this.api, fileId),
    }).pipe(
      switchMap(({ preview, facts }) => {
        if (!hasCensusGeography(preview.columns) || !facts) {
          return of({
            kind: 'series' as const,
            label: '',
            figures: [],
            series: null,
            citationFacts: null,
          });
        }

        const query = geoChartQuery(
          OVERVIEW_FRAME,
          yFieldName(preview.columns),
        );
        return this.getFileChart(fileId, {
          chartType: 'bar',
          xField: query.xField,
          yField: query.yField,
          metric: query.metric,
          keyField: query.keyField,
          areaLevel: query.areaLevel,
          limit: query.limit,
        }).pipe(
          map((chart) => ({
            kind: 'census' as const,
            label: chart.label,
            figures: sortOverviewCards(
              chart.points.map((point) => {
                const key = point.key || point.label;
                return {
                  key,
                  label: displayAreaName(point.label, key),
                  value: point.value,
                };
              }),
            ),
            series: null,
            citationFacts: facts,
          })),
        );
      }),
    );
  }

  private resolveChartFields(
    fileId: string,
    chartType: 'line' | 'bar',
    options: Pick<FileChartOptions, 'xField' | 'yField'>,
  ): Observable<ChartFieldSelection> {
    if (options.xField) {
      return of({
        xField: options.xField,
        yField: options.yField ?? null,
      });
    }

    return this.api
      .get<BackendFileDataResponse>(`/v1/dataset/files/${fileId}/data/`, {
        offset: '0',
        limit: '25',
      })
      .pipe(
        map((preview) =>
          pickChartFields(preview.columns ?? [], preview.rows ?? [], chartType),
        ),
      );
  }

  getUpdateHistory(datasetId: string): Observable<DatasetUpdateRecord[]> {
    return this.api
      .get<BackendStatusHistory[]>('/v1/dataset/status-history/', {
        dataset: datasetId,
      })
      .pipe(
        map((entries) =>
          entries
            .filter((entry) => this.matchesDataset(entry.dataset, datasetId))
            .map((entry) => ({
              date: entry.changed_at,
              note: `${entry.old_status} → ${entry.new_status}: ${entry.reason}`,
            })),
        ),
      );
  }

  getIndexingStatus(
    datasetId: string,
  ): Observable<DatasetIndexingStatus | null> {
    return this.api
      .get<BackendIndexingStatus[]>('/v1/dataset/indexing-status/', {
        dataset: datasetId,
      })
      .pipe(
        map((entries) => {
          const latest = entries
            .filter((entry) => this.matchesDataset(entry.dataset, datasetId))
            .sort(
              (a, b) =>
                new Date(b.indexed_at).getTime() -
                new Date(a.indexed_at).getTime(),
            )[0];

          if (!latest) {
            return null;
          }

          return {
            status: latest.status,
            indexedAt: latest.indexed_at,
            details: latest.details,
          };
        }),
      );
  }

  private toChartPreview(
    response: BackendChartResponse,
    fallbackType: string,
  ): DatasetChartPreview {
    const series = response.series[0];
    const points = (series?.points ?? [])
      .map((point) => {
        const rawValue = point.y ?? point.value;
        const value =
          typeof rawValue === 'number'
            ? rawValue
            : Number.parseFloat(String(rawValue ?? ''));
        if (!Number.isFinite(value)) {
          return null;
        }
        const label = String(point.label ?? point.x ?? '');
        const mapped: DatasetChartPoint = {
          label: label || String(value),
          value,
        };
        if (point.key !== undefined && point.key !== null && point.key !== '') {
          mapped.key = String(point.key);
        }
        return mapped;
      })
      .filter((point): point is DatasetChartPoint => point !== null);

    return {
      chartType: response.chart_type ?? fallbackType,
      label: series?.name?.trim() || 'Trend',
      points,
    };
  }

  private toFilePreview(response: BackendFileDataResponse): DatasetFilePreview {
    if (response.columns && response.rows) {
      return {
        columns: response.columns,
        rows: response.rows,
        offset: response.offset,
        limit: response.limit,
        returnedRows: response.returned_rows,
        totalRows: response.total_rows,
      };
    }

    const pages = response.document?.pages ?? [];
    return {
      columns: pages.length > 0 ? ['Page', 'Text'] : [],
      rows: pages.map((page) => ({
        Page: page.page_number,
        Text: page.text,
      })),
      offset: response.offset,
      limit: response.limit,
      returnedRows: pages.length,
      totalRows: null,
      pageCount: response.document?.page_count ?? null,
    };
  }

  private matchesDataset(
    dataset: string | { id: string } | undefined,
    datasetId: string,
  ): boolean {
    if (!dataset) {
      return false;
    }
    return typeof dataset === 'string'
      ? dataset === datasetId
      : dataset.id === datasetId;
  }
}
