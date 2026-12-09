import { AuthService } from '@app/core/auth/auth.service';
import { UserProfile } from '@app/core/models/user.model';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import { DatasetAdapter } from '@app/features/datasets/adapters/dataset-adapter.interface';
import { Dataset } from '@app/features/datasets/models/dataset.model';
import { DatasetCatalogStore } from '@app/features/datasets/services/dataset-catalog.store';
import { DatasetDetailCacheStore } from '@app/features/datasets/services/dataset-detail-cache.store';

const draft: Dataset = {
  id: 'draft-1',
  title: 'Unpublished census',
  description: 'Draft',
  topicSlug: 'population',
  topicName: 'Population',
  format: 'CSV',
  frequency: 'Annual',
  region: 'Secret region',
  keywords: [],
  publisher: 'NBS',
  updatedAt: '2026-01-01',
  recordCount: 1,
  license: 'Open',
  status: 'draft',
  ownerId: 'owner-1',
};

describe('DatasetDetailCacheStore', () => {
  let catalog: DatasetCatalogStore;
  let detail: DatasetDetailCacheStore;

  beforeEach(() => {
    const adapter = jasmine.createSpyObj('DatasetAdapter', [
      'list',
      'getById',
      'listTopics',
    ]) as jasmine.SpyObj<DatasetAdapter>;
    adapter.list.and.returnValue(of([]));
    adapter.listTopics.and.returnValue(of([]));
    adapter.getById.and.returnValue(of(draft));

    const auth = jasmine.createSpyObj('AuthService', [
      'canSeeAllDatasets',
      'user',
    ]);
    auth.canSeeAllDatasets.and.returnValue(false);
    auth.user.and.returnValue(null);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DatasetCatalogStore,
        DatasetDetailCacheStore,
        { provide: DATASET_ADAPTER, useValue: adapter },
        { provide: AuthService, useValue: auth },
      ],
    });

    catalog = TestBed.inject(DatasetCatalogStore);
    detail = TestBed.inject(DatasetDetailCacheStore);
  });

  it('keeps a loaded draft out of the catalog store', () => {
    detail.loadDatasetById(draft.id).subscribe();

    expect(catalog.getById(draft.id)).toBeUndefined();
    expect(catalog.listDatasets().map((item) => item.id)).not.toContain(
      draft.id,
    );
    expect(catalog.regions()).not.toContain('Secret region');
    expect(detail.visibleDataset(draft.id)).toBeUndefined();

    const auth = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    auth.user.and.returnValue({ id: 'owner-1' } as UserProfile);
    expect(detail.visibleDataset(draft.id)?.title).toBe('Unpublished census');
  });
});
