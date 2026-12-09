export type FigureRevision = 'provisional' | 'revised' | 'final';

export interface SeriesCitationFacts {
  indicator: string;
  periods: string[];
}

export interface SeriesCitation {
  line: string;
  sourceUrl: string;
}

/** Chart API refuses a limit above this and does not report the uncapped count. */
export const CITATION_DISTINCT_LIMIT = 200;

export interface DistinctField {
  labels: string[];
  pointCount: number;
}

const REVISIONS = new Set<FigureRevision>(['provisional', 'revised', 'final']);

type Row = Record<string, string | number | boolean | null>;

function column(columns: string[], name: string): string | null {
  return columns.find((item) => item.toLowerCase() === name) ?? null;
}

function cell(row: Row, key: string | null): string {
  if (!key) {
    return '';
  }
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

/** Indicator, area, and period must be on the row. A column name is not a unit. */
export function censusCitationFacts(
  columns: string[],
  rows: Row[],
): SeriesCitationFacts | null {
  const indicatorKey = column(columns, 'indicator_name');
  const areaKey = column(columns, 'area_name');
  const periodKey = column(columns, 'time_name');
  if (!indicatorKey || !areaKey || !periodKey) {
    return null;
  }

  const indicators = new Set<string>();
  const periods = new Set<string>();
  let hasArea = false;
  for (const row of rows) {
    const indicator = cell(row, indicatorKey);
    const area = cell(row, areaKey);
    const period = cell(row, periodKey);
    if (indicator) {
      indicators.add(indicator);
    }
    if (area) {
      hasArea = true;
    }
    if (period) {
      periods.add(period);
    }
  }

  const indicator = indicators.size === 1 ? [...indicators][0] : '';
  if (!indicator || !hasArea || periods.size === 0) {
    return null;
  }

  return { indicator, periods: [...periods] };
}

function cleanLabels(labels: string[]): string[] {
  return labels
    .map((label) => label.trim())
    .filter((label) => label.length > 0 && label !== '(blank)');
}

/** A full page of 200 points is truncated, so the list is not complete. */
function completeLabels(field: DistinctField): string[] | null {
  if (field.pointCount >= CITATION_DISTINCT_LIMIT) {
    return null;
  }
  return cleanLabels(field.labels);
}

/**
 * Indicator and period must be the full set. Area only has to exist:
 * the cited place is the one on screen, and a census file has more
 * places than the chart API returns.
 */
export function citationFactsFromDistinct(input: {
  indicators: DistinctField | null;
  periods: DistinctField | null;
  areas: DistinctField | null;
}): SeriesCitationFacts | null {
  if (!input.indicators || !input.periods || !input.areas) {
    return null;
  }
  const indicators = completeLabels(input.indicators);
  const periods = completeLabels(input.periods);
  const areas = cleanLabels(input.areas.labels);
  if (!indicators || !periods) {
    return null;
  }
  if (indicators.length !== 1 || periods.length === 0 || areas.length === 0) {
    return null;
  }
  return { indicator: indicators[0], periods };
}

export function seriesCitation(input: {
  indicator: string;
  area: string;
  periods: string[];
  sourceLabel: string;
  sourceUrl: string;
  unit?: string;
  revision?: string;
}): SeriesCitation | null {
  const indicator = input.indicator.trim();
  const area = input.area.trim();
  const periods = input.periods.map((period) => period.trim()).filter(Boolean);
  const sourceLabel = input.sourceLabel.trim();
  const sourceUrl = input.sourceUrl.trim();
  if (
    !indicator ||
    !area ||
    periods.length === 0 ||
    !sourceLabel ||
    !sourceUrl
  ) {
    return null;
  }

  const unit = (input.unit ?? '').trim();
  const revision = (input.revision ?? '').trim().toLowerCase();
  const recordedRevision = REVISIONS.has(revision as FigureRevision)
    ? revision
    : '';

  return {
    sourceUrl,
    line: [
      indicator,
      unit,
      area,
      periods.join(', '),
      recordedRevision,
      sourceLabel,
    ]
      .filter((part) => part.length > 0)
      .join(' · '),
  };
}
