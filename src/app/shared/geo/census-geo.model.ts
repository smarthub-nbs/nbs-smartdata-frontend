export type GeoMacro = 'all' | 'mainland' | 'island';
export type GeoGrain =
  'overview' | 'region' | 'council' | 'division' | 'locality';
export type ValueField = 'data_value' | 'datavalue';
export type AreaFilterValue = 'national' | 'all' | 'mainland' | 'island';

export const MAINLAND_PARENT_CODE = 'TZMAIN';
export const ISLAND_PARENT_CODE = 'TZ002';
export const NATIONAL_AREA_CODE = 'TZ';

export interface GeoPlace {
  key: string;
  label: string;
}

export interface GeoFrame {
  grain: GeoGrain;
  path: GeoPlace[];
  macro: GeoMacro;
}

export interface GeoChartQuery {
  xField: 'area_name';
  yField: ValueField;
  metric: 'sum';
  keyField: 'area_code';
  areaLevel: string;
  parentCode?: string;
  areaCodePrefix?: string;
  limit: number;
}

export interface CensusPlaceQuery {
  query: GeoChartQuery;
  grain: GeoGrain;
}

export const OVERVIEW_FRAME: GeoFrame = {
  grain: 'overview',
  path: [{ key: NATIONAL_AREA_CODE, label: 'Tanzania' }],
  macro: 'all',
};

export const GRAIN_LABEL: Record<GeoGrain, string> = {
  overview: 'National',
  region: 'Regions',
  council: 'Councils',
  division: 'Divisions',
  locality: 'Localities',
};

export const NEXT_GRAIN: Record<GeoGrain, GeoGrain | null> = {
  overview: 'region',
  region: 'council',
  council: 'division',
  division: 'locality',
  locality: null,
};
