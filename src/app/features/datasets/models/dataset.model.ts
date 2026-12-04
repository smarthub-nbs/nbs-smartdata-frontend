export type DatasetFormat =
  | 'CSV'
  | 'TSV'
  | 'TXT'
  | 'XLS'
  | 'XLSX'
  | 'JSON'
  | 'XML'
  | 'SDMX'
  | 'PDF'
  | 'ZIP';
export type DatasetFrequency = 'Annual' | 'Quarterly' | 'Monthly';
export type DatasetWorkflowStatus =
  'draft' | 'in_review' | 'approved' | 'rejected' | 'published';

export interface DatasetUpdateRecord {
  date: string;
  note: string;
}

export interface DatasetVersionNote {
  version: string;
  note: string;
}

export interface DatasetIndexingStatus {
  status: string;
  indexedAt: string;
  details: string;
}

export interface CitedFigure {
  indicator: string;
  subgroup: string;
  area: string;
  period: string;
  value: number;
  sourceLabel: string;
  sourceUrl: string;
}

export interface DatasetFilePreview {
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  offset: number;
  limit: number;
  returnedRows: number;
  totalRows: number | null;
  pageCount?: number | null;
}

export interface Dataset {
  id: string;
  metadataId?: string | null;
  primaryFileId?: string | null;
  fileName?: string;
  fileSize?: number | null;
  status?: DatasetWorkflowStatus;
  ownerId?: string | null;
  year?: number | null;
  title: string;
  description: string;
  topicSlug: string;
  topicName: string;
  format: DatasetFormat | null;
  frequency: DatasetFrequency | null;
  region: string;
  keywords: string[];
  publisher: string;
  updatedAt: string | null;
  recordCount: number;
  license: string;
  unit?: string;
  revision?: string;
  versions?: DatasetVersionNote[];
  sourceUrl?: string;
  dataSummary?: string;
  figures?: CitedFigure[];
  searchVisualization?: {
    type: 'population-pyramid';
    labels: string[];
    male: number[];
    female: number[];
  };
}

export interface DatasetTopic {
  id: string;
  slug: string;
  name: string;
  description: string;
  datasetCount: number;
}

export interface DatasetFilters {
  query: string;
  topicSlug: string;
  format: string;
  frequency: string;
  region: string;
  tag: string;
  license: string;
  publisher: string;
  year: string;
}

export const EMPTY_DATASET_FILTERS: DatasetFilters = {
  query: '',
  topicSlug: '',
  format: '',
  frequency: '',
  region: '',
  tag: '',
  license: '',
  publisher: '',
  year: '',
};

export interface DatasetTagOption {
  id: string;
  name: string;
  slug: string;
}

export interface DatasetChartPoint {
  label: string;
  value: number;
  key?: string;
}

export interface DatasetChartPreview {
  chartType: string;
  label: string;
  points: DatasetChartPoint[];
}

export interface DatasetSnapshotFigure {
  key: string;
  label: string;
  value: number;
}

export interface DatasetPreviewSnapshot {
  kind: 'census' | 'series';
  label: string;
  figures: DatasetSnapshotFigure[];
  series: DatasetChartPreview | null;
  citationFacts: { indicator: string; periods: string[] } | null;
}
