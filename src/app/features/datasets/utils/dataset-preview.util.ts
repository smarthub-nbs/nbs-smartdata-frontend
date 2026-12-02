import { DatasetFilePreview } from '@app/features/datasets/models/dataset.model';
import { GeoPlace, displayAreaName } from '@app/shared/geo/census-geo.util';

export const PREVIEW_PAGE_SIZE = 50;

export interface PreviewGeoQuery {
  areaLevel?: string;
  parentCode?: string;
}

export function previewOffset(page: number): number {
  return (page - 1) * PREVIEW_PAGE_SIZE;
}

export function previewHasNext(
  page: number,
  returnedRows: number,
  totalRows: number | null,
): boolean {
  const offset = previewOffset(page);
  if (totalRows !== null) {
    return offset + returnedRows < totalRows;
  }
  return returnedRows === PREVIEW_PAGE_SIZE;
}

export function previewTotalPages(
  page: number,
  returnedRows: number,
  totalRows: number | null,
): number {
  if (totalRows === null) {
    return previewHasNext(page, returnedRows, totalRows) ? page + 1 : page;
  }
  return Math.max(1, Math.ceil(totalRows / PREVIEW_PAGE_SIZE));
}

export function previewRangeLabel(
  page: number,
  returnedRows: number,
  totalRows: number | null,
): string {
  if (returnedRows === 0) {
    return '0 rows';
  }
  const start = previewOffset(page) + 1;
  const end = previewOffset(page) + returnedRows;
  return totalRows === null
    ? `${start}–${end}`
    : `${start}–${end} of ${totalRows} rows`;
}

export function columnsLookGeneric(columns: string[]): boolean {
  return (
    columns.length > 0 &&
    columns.every((column) => /^column_\d+$/i.test(column.trim()))
  );
}

export function previewGeoQuery(
  view: string,
  regionKey: string,
): PreviewGeoQuery {
  if (view !== 'regions') {
    return {};
  }
  if (regionKey) {
    return { areaLevel: 'LVL5', parentCode: regionKey };
  }
  return { areaLevel: 'LVL3' };
}

export function placesFromPreview(preview: DatasetFilePreview): GeoPlace[] {
  const places = preview.rows.flatMap((row) => {
    const key = String(row['area_code'] ?? '').trim();
    const label = String(row['area_name'] ?? '').trim();
    if (!key || !label) {
      return [];
    }
    return [{ key, label: displayAreaName(label, key) }];
  });
  return places.sort((left, right) =>
    left.label.localeCompare(right.label, undefined, { numeric: true }),
  );
}

const COLUMN_LABELS: Record<string, string> = {
  indicator_name: 'Indicator',
  subgroup_name: 'Subgroup',
  area_name: 'Area',
  area_code: 'Area code',
  area_level: 'Level',
  parent_code: 'Parent code',
  geo_parent_code: 'Parent area',
  time_name: 'Year',
  data_value: 'Value',
  datavalue: 'Value',
  source_name: 'Source',
};

export function previewColumnLabel(column: string): string {
  const key = column.trim().toLowerCase();
  const known = COLUMN_LABELS[key];
  if (known) {
    return known;
  }
  const generic = /^column_(\d+)$/.exec(key);
  if (generic) {
    return `Column ${generic[1]}`;
  }
  return key
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
