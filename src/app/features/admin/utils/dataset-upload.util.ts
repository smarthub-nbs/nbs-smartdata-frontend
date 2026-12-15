/** Matches backend DATASET_MAX_UPLOAD_SIZE (50 MiB). */
export const DATASET_MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** Matches backend DATASET_ALLOWED_FILE_EXTENSIONS. */
export const DATASET_UPLOAD_EXTENSIONS = [
  '.csv',
  '.json',
  '.pdf',
  '.tsv',
  '.txt',
  '.xls',
  '.xlsx',
  '.xml',
  '.sdmx',
  '.zip',
] as const;

const MIME_BY_EXTENSION: Record<
  (typeof DATASET_UPLOAD_EXTENSIONS)[number],
  readonly string[]
> = {
  '.csv': ['text/csv', 'application/csv', 'text/comma-separated-values'],
  '.json': ['application/json', 'text/json'],
  '.pdf': ['application/pdf'],
  '.tsv': ['text/tab-separated-values', 'text/tsv'],
  '.txt': ['text/plain'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
  '.xml': ['application/xml', 'text/xml'],
  '.sdmx': ['application/xml', 'text/xml'],
  '.zip': ['application/zip', 'application/x-zip-compressed'],
};

const KNOWN_MIME_TYPES = new Set(
  Object.values(MIME_BY_EXTENSION).flatMap((types) => types),
);

export const DATASET_UPLOAD_ACCEPT = DATASET_UPLOAD_EXTENSIONS.join(',');

export function validateDatasetUpload(file: File): string {
  const extension = fileExtension(file.name);
  if (
    !DATASET_UPLOAD_EXTENSIONS.includes(
      extension as (typeof DATASET_UPLOAD_EXTENSIONS)[number],
    )
  ) {
    return 'Unsupported file type. Use CSV, JSON, PDF, TSV, TXT, XLS, XLSX, XML, SDMX, or ZIP.';
  }

  if (file.size > DATASET_MAX_UPLOAD_BYTES) {
    return 'File exceeds the 50 MB limit.';
  }

  const mime = file.type.trim().toLowerCase();
  if (
    !mime ||
    mime === 'application/octet-stream' ||
    !KNOWN_MIME_TYPES.has(mime)
  ) {
    return '';
  }

  const expected =
    MIME_BY_EXTENSION[extension as keyof typeof MIME_BY_EXTENSION];
  if (!expected.includes(mime)) {
    return 'The file content type does not match its extension.';
  }

  return '';
}

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot < 0) {
    return '';
  }
  return name.slice(dot).toLowerCase();
}
