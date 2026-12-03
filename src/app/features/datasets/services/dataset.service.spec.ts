import { AuthService } from '@app/core/auth/auth.service';
import { UserProfile } from '@app/core/models/user.model';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import { DatasetAdapter } from '@app/features/datasets/adapters/dataset-adapter.interface';
import {
  Dataset,
  DatasetFilters,
  DatasetTopic,
} from '@app/features/datasets/models/dataset.model';
import { DatasetService } from '@app/features/datasets/services/dataset.service';

const dataset: Dataset = {
  id: 'dataset-1',
  title: 'Population',
  description: 'Population data',
  topicSlug: 'population',
  topicName: 'Population',
  format: 'CSV',
  frequency: 'Annual',
  region: 'National',
  keywords: ['population'],
  publisher: 'NBS',
  updatedAt: '2026-01-01',
  recordCount: 10,
  license: 'Open',
  status: 'published',
};

describe('DatasetService', () => {
  let service: DatasetService;
  let auth: jasmine.SpyObj<Pick<AuthService, 'canSeeAllDatasets' | 'user'>>;

  beforeEach(() => {
    const adapter = jasmine.createSpyObj('DatasetAdapter', [
      'list',
      'getById',
      'listTopics',
    ]) as jasmine.SpyObj<DatasetAdapter>;

    adapter.list.and.returnValue(of([{ ...dataset }]));
    adapter.listTopics.and.returnValue(of([]));
    auth = jasmine.createSpyObj('AuthService', ['canSeeAllDatasets', 'user']);
    auth.canSeeAllDatasets.and.returnValue(false);
    auth.user.and.returnValue(null);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DatasetService,
        {
          provide: DATASET_ADAPTER,
          useValue: adapter,
        },
        { provide: AuthService, useValue: auth },
      ],
    });

    service = TestBed.inject(DatasetService);
    service.ensureCatalogLoaded();
  });

  it('patches record count from a valid preview total', () => {
    service.patchRecordCountFromPreview(dataset.id, 25);

    expect(service.getById(dataset.id)?.recordCount).toBe(25);
  });

  it('keeps detail metadata and primary file when a list refresh omits them', (done) => {
    const adapter = TestBed.inject(
      DATASET_ADAPTER,
    ) as jasmine.SpyObj<DatasetAdapter>;

    const detailed: Dataset = {
      ...dataset,
      metadataId: 'meta-1',
      primaryFileId: 'file-1',
      title: 'Monthly Climate Observations — Dodoma (2020)',
      region: 'Dodoma',
      publisher: 'Dataset Seeder',
      license: 'Open Data Commons ODbL',
      frequency: 'Quarterly',
      recordCount: 12,
      versions: [{ version: '2', note: 'Corrected totals' }],
      fileName: 'climate.csv',
      fileSize: 4096,
    };

    adapter.getById.and.returnValue(of(detailed));
    service.loadDatasetById(detailed.id).subscribe();

    adapter.list.and.returnValue(
      of([
        {
          ...dataset,
          title: 'Climate Monthly Dodoma 2020',
          region: 'National',
          publisher: 'NBS',
        },
      ]),
    );
    service.refreshCatalog();

    setTimeout(() => {
      const merged = service.getById(detailed.id);
      expect(merged?.primaryFileId).toBe('file-1');
      expect(merged?.metadataId).toBe('meta-1');
      expect(merged?.title).toBe(
        'Monthly Climate Observations — Dodoma (2020)',
      );
      expect(merged?.region).toBe('Dodoma');
      expect(merged?.publisher).toBe('Dataset Seeder');
      expect(merged?.recordCount).toBe(12);
      expect(merged?.versions).toEqual([
        { version: '2', note: 'Corrected totals' },
      ]);
      expect(merged?.fileName).toBe('climate.csv');
      expect(merged?.fileSize).toBe(4096);
      done();
    }, 0);
  });

  it('does not put an unpublished dataset on the public catalog', () => {
    const adapter = TestBed.inject(
      DATASET_ADAPTER,
    ) as jasmine.SpyObj<DatasetAdapter>;
    const draft: Dataset = {
      ...dataset,
      id: 'draft-1',
      title: 'Unpublished census',
      region: 'Secret region',
      status: 'draft',
      ownerId: 'owner-1',
    };
    adapter.getById.and.returnValue(of(draft));

    service.loadDatasetById(draft.id).subscribe();

    expect(service.getById(draft.id)).toBeUndefined();
    expect(service.filteredDatasets().map((item) => item.id)).not.toContain(
      'draft-1',
    );
    expect(service.regions()).not.toContain('Secret region');
    expect(service.visibleDataset(draft.id)).toBeUndefined();

    auth.user.and.returnValue({ id: 'owner-1' } as UserProfile);
    expect(service.visibleDataset(draft.id)?.title).toBe('Unpublished census');

    auth.user.and.returnValue({ id: 'other-user' } as UserProfile);
    auth.canSeeAllDatasets.and.returnValue(true);
    expect(service.visibleDataset(draft.id)?.id).toBe('draft-1');
  });

  it('ignores null, zero, and unchanged preview totals', () => {
    service.patchRecordCountFromPreview(dataset.id, null);
    service.patchRecordCountFromPreview(dataset.id, 0);
    service.patchRecordCountFromPreview(dataset.id, dataset.recordCount);

    expect(service.getById(dataset.id)?.recordCount).toBe(dataset.recordCount);
  });

  it('refreshes the catalog only when marked stale', () => {
    const adapter = TestBed.inject(
      DATASET_ADAPTER,
    ) as jasmine.SpyObj<DatasetAdapter>;
    adapter.list.calls.reset();

    service.refreshCatalogIfStale();
    expect(adapter.list).not.toHaveBeenCalled();

    service.markCatalogStale();
    service.refreshCatalogIfStale();
    expect(adapter.list).toHaveBeenCalled();
  });

  it('exposes only topics with published datasets in the filter list', () => {
    const adapter = TestBed.inject(
      DATASET_ADAPTER,
    ) as jasmine.SpyObj<DatasetAdapter>;
    const http = TestBed.inject(HttpTestingController);
    const topics: DatasetTopic[] = [
      {
        id: 'topic-population',
        slug: 'population',
        name: 'Population',
        description: '',
        datasetCount: 0,
      },
      {
        id: 'topic-health',
        slug: 'health',
        name: 'Health',
        description: '',
        datasetCount: 0,
      },
    ];

    adapter.listTopics.and.returnValue(of(topics));
    service.refreshCatalog();
    const tagRequests = http.match((request) =>
      request.url.includes('/v1/dataset/tags/'),
    );
    const activeRequest = tagRequests[tagRequests.length - 1];
    expect(activeRequest).toBeTruthy();
    activeRequest.flush([]);

    expect(service.topics().map((topic) => topic.slug)).toEqual(['population']);
  });

  it('does not apply stale catalog responses when a newer load supersedes it', (done) => {
    const adapter = TestBed.inject(
      DATASET_ADAPTER,
    ) as jasmine.SpyObj<DatasetAdapter>;
    adapter.list.calls.reset();

    const staleResponse = [{ ...dataset, id: 'stale', title: 'Stale' }];
    const freshResponse = [{ ...dataset, id: 'fresh', title: 'Fresh' }];
    const slowResponse$ = new Subject<Dataset[]>();

    adapter.list.and.callFake((filters: DatasetFilters) => {
      if (filters.region === 'Arusha') {
        return slowResponse$;
      }
      return of(freshResponse);
    });

    service.setFilters({ region: 'Arusha' });
    service.setFilters({ region: '' });

    setTimeout(() => {
      expect(service.listDatasets()[0]?.id).toBe('fresh');

      slowResponse$.next(staleResponse);
      slowResponse$.complete();

      expect(service.listDatasets()[0]?.id).toBe('fresh');
      done();
    }, 0);
  });
});
