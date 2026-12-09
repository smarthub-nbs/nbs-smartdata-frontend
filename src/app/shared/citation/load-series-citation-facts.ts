import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import {
  CITATION_DISTINCT_LIMIT,
  DistinctField,
  SeriesCitationFacts,
  citationFactsFromDistinct,
} from '@app/shared/citation/series-citation.util';

interface ChartPoint {
  label?: string | number | null;
}

interface ChartResponse {
  point_count?: number;
  series?: { points?: ChartPoint[] }[];
}

type CitationField = 'indicator_name' | 'time_name' | 'area_name';

export function citationDistinctParams(
  field: CitationField,
): Record<string, string> {
  return {
    chart_type: 'line',
    x_field: field,
    metric: 'count',
    limit: String(CITATION_DISTINCT_LIMIT),
    sort: 'asc',
  };
}

function distinctField(response: ChartResponse): DistinctField {
  const points = response.series?.[0]?.points ?? [];
  return {
    labels: points.map((point) => {
      if (point.label === null || point.label === undefined) {
        return '';
      }
      return String(point.label);
    }),
    pointCount: response.point_count ?? points.length,
  };
}

/** Groups the whole file. A failed or truncated field is not a citation. */
export function loadSeriesCitationFacts(
  api: ApiService,
  fileId: string,
): Observable<SeriesCitationFacts | null> {
  const path = `/v1/dataset/files/${fileId}/chart/`;
  const field = (name: CitationField) =>
    api.get<ChartResponse>(path, citationDistinctParams(name)).pipe(
      map((response) => distinctField(response)),
      catchError(() => of(null)),
    );

  return forkJoin({
    indicators: field('indicator_name'),
    periods: field('time_name'),
    areas: field('area_name'),
  }).pipe(map((fields) => citationFactsFromDistinct(fields)));
}
