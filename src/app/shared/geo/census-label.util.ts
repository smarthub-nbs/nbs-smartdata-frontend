import {
  ISLAND_PARENT_CODE,
  MAINLAND_PARENT_CODE,
  NATIONAL_AREA_CODE,
  ValueField,
} from '@app/shared/geo/census-geo.model';

const NUMBER_FORMAT = new Intl.NumberFormat('en-TZ', {
  maximumFractionDigits: 0,
});

export function hasCensusGeography(columns: string[]): boolean {
  const names = new Set(columns.map((column) => column.toLowerCase()));
  return (
    names.has('area_level') &&
    names.has('area_name') &&
    (names.has('data_value') || names.has('datavalue'))
  );
}

export function yFieldName(columns: string[]): ValueField {
  const names = new Set(columns.map((column) => column.toLowerCase()));
  return names.has('datavalue') && !names.has('data_value')
    ? 'datavalue'
    : 'data_value';
}

export function displayAreaName(name: string, code: string): string {
  if (code === ISLAND_PARENT_CODE || name.trim().toLowerCase() === 'zanzibar') {
    return 'Island (Zanzibar)';
  }
  return name;
}

export function formatCensusNumber(value: number): string {
  return NUMBER_FORMAT.format(value);
}

export function overviewHint(code: string): string {
  if (code === MAINLAND_PARENT_CODE) {
    return 'View Mainland regions';
  }
  if (code === ISLAND_PARENT_CODE) {
    return 'View Island regions';
  }
  return 'View all regions';
}

export function sortOverviewCards<T extends { key: string }>(points: T[]): T[] {
  const order = [NATIONAL_AREA_CODE, MAINLAND_PARENT_CODE, ISLAND_PARENT_CODE];
  return [...points].sort((left, right) => {
    const leftIndex = order.indexOf(left.key);
    const rightIndex = order.indexOf(right.key);
    return (
      (leftIndex === -1 ? 99 : leftIndex) -
      (rightIndex === -1 ? 99 : rightIndex)
    );
  });
}

export function publicIndicatorLead(description: string): string {
  return description.trim();
}

const COLUMN_UNITS = new Set(['data_value', 'datavalue', 'count', 'value']);

/** A column name is not a unit. Real units are returned unchanged. */
export function displayMeasure(unit: string, _name: string): string {
  if (COLUMN_UNITS.has(unit.trim().toLowerCase())) {
    return '';
  }
  return unit;
}
