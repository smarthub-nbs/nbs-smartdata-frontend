export type ExploreChartType = 'line' | 'bar';
export type ExploreKind = 'census-geo' | 'time-series';

export interface TimeSeriesPoint {
  label: string;
  value: number;
}

export interface RegionalValue {
  region: string;
  value: number;
  key?: string;
}

export interface ExploreIndicator {
  id: string;
  name: string;
  unit: string;
  description: string;
  topicSlug: string;
  kind: ExploreKind;
  /** Pending figures are listed, then loaded only when selected. */
  figure?: 'pending' | 'ready';
  fileId?: string;
  yField?: 'data_value' | 'datavalue';
  overview: RegionalValue[];
  timeSeries: TimeSeriesPoint[];
  regional: RegionalValue[];
  citationFacts?: { indicator: string; periods: string[] };
  measureUnit?: string;
  revision?: string;
}
