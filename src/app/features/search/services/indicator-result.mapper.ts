import { CitedFigure, Dataset } from '@app/features/datasets';
import { citedFigure } from '@app/features/search/utils/cited-figure.util';

export interface TispCensusRow {
  data_value: number | null;
  area_name: string;
  area_code: string;
  area_level: string;
  area_tag: number;
  time_name: string;
  parent_code: string | null;
  indicator_name: string;
}

export interface TispDatavalueRow {
  data_value?: number | null;
  datavalue?: number | null;
  area_code?: string | null;
  area_level?: string | null;
  area_name: string;
  time_name: string;
  indicator_name: string;
  subgroupkey?: number | null;
  subgroup_name?: string | null;
  subgroup_code?: string | null;
  source_name?: string | null;
}

export interface TispFilterPaneRow {
  indicatorkey: number;
  timeperiodkey: number;
  timeperiod_name: string;
  sectorkey: number;
  sector_name: string;
  sector_short_name?: string;
  subsectorkey: number;
  subsector_name: string;
  indicator_name: string;
  indicator_metadata?: string | null;
  tag?: number | null;
}

export interface TispSubgroup {
  subgroupkey: number;
  subgroupName: string;
}

export function cleanTitle(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function formatValue(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return 'no value';
  }
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);
}

export function tokenize(query: string): string[] {
  return query
    .split(/[\s,.;:!?()[\]'"-]+/)
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length >= 3);
}

export function extractYears(query: string): number[] {
  const matches = query.match(/\b(?:19|20)\d{2}\b/g) ?? [];
  return matches.map((match) => Number(match));
}

export function inferTopic(text: string): { slug: string; name: string } {
  const normalized = text.toLowerCase();
  if (/(population|census|demograph|household)/.test(normalized)) {
    return { slug: 'population', name: 'Population' };
  }
  if (/(gdp|econom|inflation|price|cpi|trade|labour|labor)/.test(normalized)) {
    return { slug: 'economy', name: 'Economy & labour' };
  }
  if (/(agriculture|crop|maize|rice|livestock|food)/.test(normalized)) {
    return { slug: 'agriculture', name: 'Agriculture' };
  }
  if (/(health|hospital|clinic|dispensar)/.test(normalized)) {
    return { slug: 'health', name: 'Health' };
  }
  if (/(education|school|student|teacher|litera)/.test(normalized)) {
    return { slug: 'education', name: 'Education' };
  }
  return { slug: 'official-statistics', name: 'Official statistics' };
}

export function toFrequency(timeperiodName: string): Dataset['frequency'] {
  const normalized = timeperiodName.trim().toLowerCase();
  if (normalized.includes('month')) {
    return 'Monthly';
  }
  if (normalized.includes('quarter')) {
    return 'Quarterly';
  }
  if (normalized === 'annual' || normalized === 'yearly') {
    return 'Annual';
  }
  return null;
}

export function dedupeDatasets(datasets: Dataset[]): Dataset[] {
  return [
    ...new Map(datasets.map((dataset) => [dataset.id, dataset])).values(),
  ];
}

export function summarizeDatavalues(values: TispDatavalueRow[]): string {
  return summarizeCitedFigures(
    values.flatMap((value) => {
      const figure = citedFigure({
        indicator: cleanTitle(value.indicator_name),
        subgroup: cleanTitle(value.subgroup_name ?? ''),
        area: cleanTitle(value.area_name),
        period: readableTime(value.time_name),
        value: value.data_value ?? value.datavalue ?? null,
        sourceLabel: 'TISP indicator table',
        sourceUrl: 'https://tisp.nbs.go.tz',
      });
      return figure ? [figure] : [];
    }),
  );
}

export function summarizeCitedFigures(figures: CitedFigure[]): string {
  const facts = figures.slice(0, 3).map((figure) => {
    const subject = figure.subgroup
      ? `${figure.indicator} for ${figure.subgroup}`
      : figure.indicator;
    return factSentence(
      subject,
      figure.area,
      formatValue(figure.value),
      figure.period,
    );
  });
  if (facts.length === 0) {
    return '';
  }
  return `${facts.join('; ')}.`;
}

export function filterDatavaluesForQuery(
  values: TispDatavalueRow[],
  query: string,
): TispDatavalueRow[] {
  const normalizedQuery = query.toLowerCase();
  const knownAreas = [
    'tanzania',
    'mainland',
    'zanzibar',
    'arusha',
    'dar es salaam',
    'dodoma',
    'mwanza',
    'mbeya',
    'morogoro',
    'tanga',
    'tanga mjini',
    'tanga city',
    'tanga cc',
    'tanga city council',
    'simiyu',
    'mara',
    'kigoma',
    'kilimanjaro',
    'tabora',
    'iringa',
    'mtwara',
    'lindi',
    'pwani',
    'geita',
    'katavi',
    'rukwa',
    'singida',
    'shinyanga',
    'kagera',
    'njombe',
  ];
  let requestedAreas = knownAreas.filter((area) =>
    normalizedQuery.includes(area),
  );
  if (
    requestedAreas.some((area) =>
      ['tanga cc', 'tanga city council', 'tanga mjini', 'tanga city'].includes(
        area,
      ),
    )
  ) {
    requestedAreas = requestedAreas.filter((area) => area !== 'tanga');
  }
  if (requestedAreas.length === 0) {
    return values;
  }

  const matchingRows = values.filter((value) => {
    const areaName = value.area_name.toLowerCase();
    const areaCode = value.area_code?.toLowerCase() ?? '';
    return requestedAreas.some((area) => {
      if (
        area === 'tanga mjini' ||
        area === 'tanga city' ||
        area === 'tanga cc' ||
        area === 'tanga city council'
      ) {
        return [
          'tanga mjini',
          'tanga city',
          'tanga municipal',
          'tanga cc',
          'tanga city council',
        ].includes(areaName);
      }
      return areaName === area || areaCode === area;
    });
  });

  return matchingRows;
}

export function prioritizeDatavalues(
  values: TispDatavalueRow[],
): TispDatavalueRow[] {
  const areaPriority = (value: TispDatavalueRow): number => {
    const areaCode = value.area_code?.toUpperCase();
    const areaName = value.area_name.toLowerCase();
    if (areaCode === 'TZ' || areaName === 'tanzania') {
      return 0;
    }
    if (areaCode === 'TZMAIN' || areaName === 'mainland') {
      return 1;
    }
    if (areaCode === 'TZ002' || areaName === 'zanzibar') {
      return 2;
    }
    if (value.area_level === 'LVL1') {
      return 3;
    }
    if (value.area_level === 'LVL2') {
      return 4;
    }
    return 5;
  };

  return [...values].sort((a, b) => {
    const priorityDiff = areaPriority(a) - areaPriority(b);
    if (priorityDiff !== 0) {
      return priorityDiff;
    }
    return a.area_name.localeCompare(b.area_name);
  });
}

export function mapIndicatorRow(
  row: TispFilterPaneRow,
  subgroup: TispSubgroup | null,
  values: TispDatavalueRow[],
  sourceBaseUrl: string,
): Dataset {
  const indicator = cleanTitle(row.indicator_name);
  const subgroupName = subgroup ? cleanTitle(subgroup.subgroupName) : '';
  const sector = row.sector_name.trim();
  const sourceUrl = new URL(`${sourceBaseUrl}/datavalue`);
  sourceUrl.searchParams.set('tag', String(row.tag ?? 0));
  sourceUrl.searchParams.set('timeperiodkey', String(row.timeperiodkey));
  sourceUrl.searchParams.set('indicatorkey', String(row.indicatorkey));
  if (subgroup) {
    sourceUrl.searchParams.set('subgroupkey', String(subgroup.subgroupkey));
  }
  const figures = values.flatMap((value) => {
    const figure = citedFigure({
      indicator: cleanTitle(value.indicator_name) || indicator,
      subgroup: cleanTitle(value.subgroup_name ?? '') || subgroupName,
      area: cleanTitle(value.area_name),
      period: readableTime(value.time_name),
      value: value.data_value ?? value.datavalue ?? null,
      sourceLabel: 'TISP indicator table',
      sourceUrl: sourceUrl.toString(),
    });
    return figure ? [figure] : [];
  });
  const dataSummary = summarizeCitedFigures(figures);

  return {
    id: `external-tisp-indicator-${row.indicatorkey}-${row.timeperiodkey}-${subgroup?.subgroupkey ?? 'all'}`,
    title: subgroupName ? `${indicator} (${subgroupName})` : indicator,
    description: dataSummary,
    topicSlug: slug(sector) || 'uncategorized',
    topicName: sector,
    format: null,
    frequency: toFrequency(row.timeperiod_name),
    region: '',
    keywords: [
      sector,
      row.subsector_name,
      row.indicator_name,
      subgroupName,
      row.timeperiod_name,
    ].filter((keyword) => keyword.trim().length > 0),
    publisher: 'National Bureau of Statistics',
    updatedAt: null,
    recordCount: values.length,
    license: '',
    sourceUrl: sourceUrl.toString(),
    dataSummary,
    figures: figures.slice(0, 8),
  };
}

export function mapCensusRow(
  row: TispCensusRow,
  sourceBaseUrl: string,
): Dataset {
  const indicator = cleanTitle(row.indicator_name);
  const area = cleanTitle(row.area_name);
  const value = formatValue(row.data_value);
  const sourceUrl = `${sourceBaseUrl}/census/dmdata/`;
  const figure = citedFigure({
    indicator,
    subgroup: '',
    area,
    period: readableTime(row.time_name),
    value: row.data_value,
    sourceLabel: 'TISP census table',
    sourceUrl,
  });

  return {
    id: `external-tisp-census-${slug(`${indicator}-${row.area_code}-${row.time_name}`)}`,
    title: titledFact(indicator, area, row.time_name),
    description: figure
      ? censusDescription(value, area, row.time_name, row.area_level)
      : `${indicator} in ${area}.`,
    topicSlug: 'official-statistics',
    topicName: 'Official statistics',
    format: null,
    frequency: toFrequency(row.time_name),
    region: '',
    keywords: [row.indicator_name, row.area_name, row.time_name].filter(
      (keyword) => keyword.trim().length > 0,
    ),
    publisher: 'National Bureau of Statistics',
    updatedAt: null,
    recordCount: 1,
    license: '',
    sourceUrl,
    dataSummary: figure
      ? `${factSentence(indicator, area, value, row.time_name)}.`
      : '',
    figures: figure ? [figure] : [],
  };
}

function factSentence(
  subject: string,
  area: string,
  value: string,
  timeName: string | null | undefined,
): string {
  const year = readableTime(timeName);
  const when = year ? ` in ${year}` : '';
  return `${subject} in ${area} was ${value}${when}`;
}

function readableTime(timeName: string | null | undefined): string {
  return (timeName ?? '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function titledFact(indicator: string, area: string, timeName: string): string {
  const year = readableTime(timeName);
  return year ? `${indicator} in ${area} (${year})` : `${indicator} in ${area}`;
}

function censusDescription(
  value: string,
  area: string,
  timeName: string,
  areaLevel: string,
): string {
  const year = readableTime(timeName);
  const when = year ? ` in ${year}` : '';
  return `TISP census data reports ${value} for ${area}${when}. Area level: ${areaLevel}.`;
}
