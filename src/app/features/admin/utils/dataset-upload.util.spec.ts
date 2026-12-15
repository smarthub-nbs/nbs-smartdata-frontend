import {
  DATASET_MAX_UPLOAD_BYTES,
  validateDatasetUpload,
} from '@app/features/admin/utils/dataset-upload.util';

function uploadFile(name: string, type: string, size = 12): File {
  const file = new File(['sample'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('validateDatasetUpload', () => {
  it('accepts a CSV file', () => {
    expect(validateDatasetUpload(uploadFile('series.csv', 'text/csv'))).toBe(
      '',
    );
  });

  it('accepts an XLSX file', () => {
    expect(
      validateDatasetUpload(
        uploadFile(
          'series.xlsx',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ),
      ),
    ).toBe('');
  });

  it('rejects an unsupported extension', () => {
    expect(validateDatasetUpload(uploadFile('notes.exe', ''))).toContain(
      'Unsupported file type',
    );
  });

  it('rejects a file over the backend size limit', () => {
    expect(
      validateDatasetUpload(
        uploadFile('series.csv', 'text/csv', DATASET_MAX_UPLOAD_BYTES + 1),
      ),
    ).toBe('File exceeds the 50 MB limit.');
  });

  it('accepts a file at the backend size limit', () => {
    expect(
      validateDatasetUpload(
        uploadFile('series.csv', 'text/csv', DATASET_MAX_UPLOAD_BYTES),
      ),
    ).toBe('');
  });

  it('accepts a supported file when the browser omits the MIME type', () => {
    expect(validateDatasetUpload(uploadFile('series.csv', ''))).toBe('');
  });

  it('accepts an unknown MIME type when the extension is supported', () => {
    expect(
      validateDatasetUpload(uploadFile('series.csv', 'application/x-unknown')),
    ).toBe('');
  });

  it('rejects a known MIME type that does not match the extension', () => {
    expect(
      validateDatasetUpload(uploadFile('series.csv', 'application/pdf')),
    ).toBe('The file content type does not match its extension.');
  });
});
