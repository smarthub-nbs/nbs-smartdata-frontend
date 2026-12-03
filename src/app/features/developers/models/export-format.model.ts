export type DatasetExportFormat = 'csv' | 'json' | 'xlsx' | 'pdf' | 'sdmx';

export interface ExportFormatOption {
  id: DatasetExportFormat;
  label: string;
  description: string;
}

export const EXPORT_FORMAT_OPTIONS: ExportFormatOption[] = [
  {
    id: 'csv',
    label: 'CSV',
    description: 'Download the published CSV file',
  },
  {
    id: 'xlsx',
    label: 'Excel',
    description: 'Download the published spreadsheet file',
  },
  {
    id: 'json',
    label: 'JSON',
    description: 'Download the published JSON file',
  },
  {
    id: 'sdmx',
    label: 'SDMX',
    description: 'Download the published SDMX or XML file',
  },
  {
    id: 'pdf',
    label: 'PDF report',
    description: 'Download the published PDF file',
  },
];
