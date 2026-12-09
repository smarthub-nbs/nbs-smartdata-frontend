import {
  OVERVIEW_FRAME,
  geoChartQuery,
  hasCensusGeography,
  yFieldName,
} from '@app/shared/geo/census-geo.util';

type PreviewCell = string | number | boolean | null;

export interface ChartFieldSelection {
  xField: string | null;
  yField: string | null;
  areaLevel?: string;
  keyField?: string;
  limit?: number;
}

export interface ChartRequestOptions {
  sort?: 'asc' | 'desc';
  limit?: number;
  groupBy?: string;
  metric?: string;
  keyField?: string;
  parentCode?: string;
  areaCodePrefix?: string;
}

const LINE_X_CANDIDATES = [
  'time_name',
  'month',
  'period',
  'date',
  'time',
  'year',
  'year_code',
] as const;
const BAR_X_CANDIDATES = [
  'area_name',
  'region',
  'country',
  'geo',
  'geography',
  'area',
  'district',
  'zone',
  'facility_type',
  'sector',
  'crop',
  'indicator',
  'service',
  'energy_source',
  'transport_mode',
  'visitor_origin',
  'education_level',
  'commodity',
  'age_group',
] as const;
const Y_CANDIDATES = ['data_value', 'datavalue', 'value', 'count'] as const;
const IDENTIFIER_COLUMN = /(_code|_level|_id|_key|_tag)$/i;

export function pickChartFields(
  columns: string[],
  rows: Record<string, PreviewCell>[],
  chartType: 'line' | 'bar',
): ChartFieldSelection {
  if (columns.length === 0) {
    return { xField: null, yField: null };
  }

  const preferred = chartType === 'bar' ? BAR_X_CANDIDATES : LINE_X_CANDIDATES;
  const fallback = chartType === 'bar' ? LINE_X_CANDIDATES : BAR_X_CANDIDATES;
  let xField =
    findColumn(columns, preferred) ??
    findColumn(columns, fallback) ??
    columns[0] ??
    null;

  if (xField && rows.length >= 2 && distinctCount(rows, xField) < 2) {
    const fallbackX = findColumn(columns, fallback);
    if (
      fallbackX &&
      fallbackX !== xField &&
      distinctCount(rows, fallbackX) >= 2
    ) {
      xField = fallbackX;
    }
  }

  const reserved = new Set(
    [...LINE_X_CANDIDATES, ...BAR_X_CANDIDATES].map((name) =>
      name.toLowerCase(),
    ),
  );
  const preferredY = findColumn(columns, Y_CANDIDATES);
  const yField =
    (preferredY && preferredY !== xField ? preferredY : null) ??
    columns.find((column) => {
      if (column === xField) {
        return false;
      }
      if (reserved.has(column.toLowerCase())) {
        return false;
      }
      if (IDENTIFIER_COLUMN.test(column)) {
        return false;
      }
      return rows.some((row) => isNumeric(row[column]));
    }) ??
    null;

  if (xField && hasCensusGeography(columns) && isGeographicField(xField)) {
    const query = geoChartQuery(OVERVIEW_FRAME, yFieldName(columns));
    return {
      xField: findColumn(columns, [query.xField]) ?? xField,
      yField: findColumn(columns, [query.yField]) ?? yField,
      areaLevel: query.areaLevel,
      keyField: findColumn(columns, [query.keyField]) ?? undefined,
      limit: query.limit,
    };
  }

  return { xField, yField };
}

export function chartRequestParams(
  chartType: 'line' | 'bar',
  fields: ChartFieldSelection,
  options: ChartRequestOptions,
  areaLevel?: string,
): Record<string, string> {
  const params: Record<string, string> = {
    chart_type: chartType,
    limit: String(options.limit ?? fields.limit ?? 12),
    x_field: fields.xField ?? '',
    metric: options.metric ?? (fields.yField ? 'sum' : 'count'),
  };
  if (options.sort) {
    params['sort'] = options.sort;
  }
  if (options.groupBy) {
    params['group_by'] = options.groupBy;
  }
  if (fields.yField) {
    params['y_field'] = fields.yField;
  }
  if (!options.sort && fields.xField && isGeographicField(fields.xField)) {
    params['sort'] = 'desc';
  }
  const keyField = options.keyField ?? fields.keyField;
  if (keyField) {
    params['key_field'] = keyField;
  }
  if (areaLevel) {
    params['area_level'] = areaLevel;
  }
  if (options.parentCode) {
    params['parent_code'] = options.parentCode;
  }
  if (options.areaCodePrefix) {
    params['area_code_prefix'] = options.areaCodePrefix;
  }
  return params;
}

function isGeographicField(field: string): boolean {
  return (BAR_X_CANDIDATES as readonly string[]).includes(field.toLowerCase());
}

function distinctCount(
  rows: Record<string, PreviewCell>[],
  field: string,
): number {
  return new Set(rows.map((row) => String(row[field] ?? ''))).size;
}

function findColumn(
  columns: string[],
  candidates: readonly string[],
): string | null {
  for (const candidate of candidates) {
    const match = columns.find(
      (column) => column.toLowerCase() === candidate.toLowerCase(),
    );
    if (match) {
      return match;
    }
  }
  return null;
}

function isNumeric(value: PreviewCell | undefined): boolean {
  if (typeof value === 'number') {
    return Number.isFinite(value);
  }
  if (typeof value === 'boolean') {
    return true;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return false;
  }
  return Number.isFinite(Number.parseFloat(value));
}
