import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '@app/core/models/api-error.model';
import { Dataset } from '@app/features/datasets/models/dataset.model';
import { DatasetDownloadService } from '@app/features/datasets/services/dataset-download.service';
import { environment } from '@env/environment';

const dataset: Dataset = {
  id: 'pop-1',
  title: 'Population',
  description: 'Counts',
  topicSlug: 'population',
  topicName: 'Population',
  format: 'XLS',
  frequency: 'Annual',
  region: 'National',
  keywords: [],
  publisher: 'NBS',
  updatedAt: '2022-01-01',
  recordCount: 1,
  license: 'Open',
  primaryFileId: 'file-1',
};

const downloadUrl = `${environment.apiBaseUrl}/v1/dataset/files/file-1/download/`;

describe('DatasetDownloadService', () => {
  let service: DatasetDownloadService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        DatasetDownloadService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(DatasetDownloadService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('keeps the Content-Disposition name for an XLS file', () => {
    const filename = download({
      'Content-Type': 'application/vnd.ms-excel',
      'Content-Disposition': 'attachment; filename="climate.xls"',
    });

    expect(filename).toBe('climate.xls');
  });

  it('keeps an XLS extension when Content-Disposition is absent', () => {
    const filename = download(
      { 'Content-Type': 'application/vnd.ms-excel' },
      dataset,
    );

    expect(filename).toBe('population.xls');
  });

  it('keeps the Content-Disposition name for an XLSX file', () => {
    const filename = download(
      {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="climate.xlsx"',
      },
      { ...dataset, format: 'XLSX' },
    );

    expect(filename).toBe('climate.xlsx');
  });

  it('keeps an XLSX extension when Content-Disposition is absent', () => {
    const filename = download(
      {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
      { ...dataset, format: 'XLSX' },
    );

    expect(filename).toBe('population.xlsx');
  });

  it('uses the dataset format for a CSV fallback filename', () => {
    const filename = download(
      { 'Content-Type': 'application/octet-stream' },
      { ...dataset, format: 'CSV' },
    );

    expect(filename).toBe('population.csv');
  });

  it('uses the dataset format for a JSON fallback filename', () => {
    const filename = download(
      { 'Content-Type': 'application/octet-stream' },
      { ...dataset, format: 'JSON' },
    );

    expect(filename).toBe('population.json');
  });

  it('reports an empty download response', () => {
    let message = '';
    service.downloadPrimaryFile(dataset).subscribe({
      error: (error: unknown) => {
        message = error instanceof Error ? error.message : '';
      },
    });

    http.expectOne(downloadUrl).flush(null, {
      status: 200,
      statusText: 'OK',
    });

    expect(message).toBe('Download failed: empty response.');
  });

  it('rejects a dataset without a primary file', () => {
    expect(() =>
      service.downloadPrimaryFile({ ...dataset, primaryFileId: null }),
    ).toThrowError('No downloadable file is available for this dataset.');
    http.expectNone(downloadUrl);
  });

  it('passes through a backend 403 response', () => {
    const error = failedDownload(403, 'Forbidden');

    expect(error).toEqual(
      jasmine.objectContaining<Partial<ApiError>>({
        status: 403,
        message: 'You do not have permission to download this file.',
      }),
    );
  });

  it('passes through a backend 404 response', () => {
    const error = failedDownload(404, 'Not Found');

    expect(error).toEqual(
      jasmine.objectContaining<Partial<ApiError>>({
        status: 404,
        message: 'This file is not available.',
      }),
    );
  });

  function download(
    headers: Record<string, string>,
    current: Dataset = dataset,
  ): string {
    let filename = '';
    const original = document.createElement.bind(document);
    spyOn(URL, 'createObjectURL').and.returnValue('blob:file');
    spyOn(URL, 'revokeObjectURL');
    spyOn(document, 'createElement').and.callFake((tag: string) => {
      const element = original(tag);
      if (tag === 'a') {
        spyOn(element, 'click').and.callFake(() => {
          filename = (element as HTMLAnchorElement).download;
        });
      }
      return element;
    });

    service.downloadPrimaryFile(current).subscribe();
    http.expectOne(downloadUrl).flush(new Blob(['file']), {
      status: 200,
      statusText: 'OK',
      headers,
    });
    return filename;
  }

  function failedDownload(status: number, statusText: string): ApiError {
    let caught = new ApiError('', 0);
    service.downloadPrimaryFile(dataset).subscribe({
      error: (error: ApiError) => {
        caught = error;
      },
    });
    http.expectOne(downloadUrl).flush(new Blob(['denied']), {
      status,
      statusText,
    });
    return caught;
  }
});
