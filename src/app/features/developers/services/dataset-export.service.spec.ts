import { TestBed } from '@angular/core/testing';
import { Dataset } from '@app/features/datasets';
import { DatasetExportFormat } from '@app/features/developers/models/export-format.model';
import { DatasetExportService } from '@app/features/developers/services/dataset-export.service';

const dataset = {
  id: 'pop-1',
  title: 'Population',
  description: 'Counts',
  topicSlug: 'population',
  topicName: 'Population',
  format: 'CSV',
  frequency: 'Annual',
  region: 'National',
  keywords: [],
  publisher: 'NBS',
  updatedAt: '2022-01-01',
  recordCount: 1,
  license: 'Open',
} as Dataset;

const formats: DatasetExportFormat[] = ['csv', 'json', 'xlsx', 'pdf', 'sdmx'];

describe('DatasetExportService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('does not write generated statistical rows', () => {
    const service = TestBed.inject(DatasetExportService);

    for (const format of formats) {
      let message = '';
      service.export(dataset, format).subscribe({
        next: () => fail('export should not produce a file'),
        error: (error: unknown) => {
          message = error instanceof Error ? error.message : '';
        },
      });
      expect(message).toContain('Download the published file');
      expect(message).not.toContain('Dodoma');
    }
  });
});
