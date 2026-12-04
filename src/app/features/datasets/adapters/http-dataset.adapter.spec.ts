import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { HttpDatasetAdapter } from '@app/features/datasets/adapters/http-dataset.adapter';
import { BackendDataset } from '@app/features/datasets/models/dataset-api.model';
import { Dataset } from '@app/features/datasets/models/dataset.model';

function published(versions: BackendDataset['versions']): BackendDataset {
  return {
    id: 'ds-1',
    slug: 'population',
    status: 'published',
    category: null,
    metadata: [],
    versions,
    published_at: null,
  };
}

function file(id: string, format: string, primary = true) {
  return {
    id,
    filename: `${id}.${format}`,
    file_format: format,
    is_primary: primary,
    is_safe: true,
    validation_status: 'validated',
  };
}

describe('HttpDatasetAdapter latest version', () => {
  let adapter: HttpDatasetAdapter;
  let api: jasmine.SpyObj<Pick<ApiService, 'get'>>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', ['get']);
    TestBed.configureTestingModule({
      providers: [HttpDatasetAdapter, { provide: ApiService, useValue: api }],
    });
    adapter = TestBed.inject(HttpDatasetAdapter);
  });

  function listed(dataset: BackendDataset): Dataset | undefined {
    api.get.and.returnValue(of([dataset]));
    let result: Dataset[] = [];
    adapter.list().subscribe((datasets) => {
      result = datasets;
    });
    return result[0];
  }

  it('reads the primary file and format from the same latest version', () => {
    const dataset = listed(
      published([
        {
          version_number: 1,
          files: [file('old', 'csv')],
        },
        {
          version_number: '2',
          files: [file('notes', 'pdf', false), file('current', 'json')],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBe('current');
    expect(dataset?.format).toBe('JSON');
  });

  it('ignores a version number that is not finite', () => {
    const dataset = listed(
      published([
        {
          version_number: 'not-a-version',
          files: [file('bad', 'csv')],
        },
        {
          version_number: 3,
          files: [file('current', 'xlsx')],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBe('current');
    expect(dataset?.format).toBe('XLSX');
  });

  it('returns no file when the latest version has none', () => {
    const dataset = listed(
      published([
        {
          version_number: 1,
          files: [file('old', 'csv')],
        },
        {
          version_number: 4,
          files: [],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBeNull();
    expect(dataset?.format).toBeNull();
  });

  it('uses the last version when none of the numbers are valid', () => {
    const dataset = listed(
      published([
        { version_number: 'nope', files: [file('first', 'csv')] },
        { version_number: Number.NaN, files: [file('last', 'json')] },
      ]),
    );

    expect(dataset?.primaryFileId).toBe('last');
    expect(dataset?.format).toBe('JSON');
  });

  it('uses a safe file when the primary file is marked unsafe', () => {
    const dataset = listed(
      published([
        {
          version_number: 2,
          files: [
            { ...file('bad', 'csv'), is_safe: false },
            { ...file('good', 'json', false), is_safe: true },
          ],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBe('good');
    expect(dataset?.format).toBe('JSON');
  });

  it('returns no file when every file is marked unsafe', () => {
    const dataset = listed(
      published([
        {
          version_number: 1,
          files: [{ ...file('bad', 'csv'), is_safe: false }],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBeNull();
    expect(dataset?.format).toBeNull();
  });

  it('does not select a rejected file marked safe', () => {
    const dataset = listed(
      published([
        {
          version_number: 1,
          files: [
            {
              ...file('rejected', 'csv'),
              is_safe: true,
              validation_status: 'rejected',
            },
          ],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBeNull();
  });

  it('does not select a file when is_safe is missing', () => {
    const dataset = listed(
      published([
        {
          version_number: 1,
          files: [
            {
              id: 'missing-flag',
              filename: 'missing-flag.csv',
              file_format: 'csv',
              is_primary: true,
              validation_status: 'validated',
            },
          ],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBeNull();
  });

  it('does not use an older version when the latest version has no eligible file', () => {
    const dataset = listed(
      published([
        {
          version_number: 1,
          files: [file('older', 'csv')],
        },
        {
          version_number: 2,
          files: [{ ...file('latest', 'csv'), is_safe: false }],
        },
      ]),
    );

    expect(dataset?.primaryFileId).toBeNull();
  });

  it('returns no file when the list payload has no versions', () => {
    api.get.and.returnValue(
      of([
        {
          id: 'ds-1',
          slug: 'population',
          status: 'published',
          category: null,
          published_at: null,
        },
      ]),
    );
    let result: Dataset[] = [];
    adapter.list().subscribe((datasets) => {
      result = datasets;
    });

    expect(result[0]?.primaryFileId).toBeNull();
  });

  it('reads the primary file name and size from the latest version', () => {
    const dataset = listed(
      published([
        {
          version_number: 1,
          files: [{ ...file('old', 'csv'), file_size: 10 }],
        },
        {
          version_number: 2,
          files: [
            {
              ...file('current', 'json'),
              filename: 'accounts.json',
              file_size: 2048,
            },
          ],
        },
      ]),
    );

    expect(dataset?.fileName).toBe('accounts.json');
    expect(dataset?.fileSize).toBe(2048);
  });

  it('keeps version notes and drops blank changelogs', () => {
    const dataset = listed(
      published([
        { version_number: 2, changelog: '  Corrected totals  ', files: [] },
        { version_number: 1, changelog: 'Initial release', files: [] },
        { version_number: 3, changelog: '   ', files: [] },
      ]),
    );

    expect(dataset?.versions).toEqual([
      { version: '1', note: 'Initial release' },
      { version: '2', note: 'Corrected totals' },
    ]);
  });
});
