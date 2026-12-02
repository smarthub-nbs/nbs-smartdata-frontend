import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import { DatasetAdapter } from '@app/features/datasets/adapters/dataset-adapter.interface';
import {
  Dataset,
  DatasetFilters,
  DatasetTagOption,
  DatasetTopic,
} from '@app/features/datasets/models/dataset.model';
import { DatasetCatalogStore } from '@app/features/datasets/services/dataset-catalog.store';

const published: Dataset = {
  id: 'ds-1',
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

const topic: DatasetTopic = {
  id: 'topic-1',
  slug: 'population',
  name: 'Population',
  description: '',
  datasetCount: 1,
};

const tag: DatasetTagOption = {
  id: 'tag-1',
  name: 'Census',
  slug: 'census',
};

describe('DatasetCatalogStore facets', () => {
  let store: DatasetCatalogStore;
  let datasetsMode: 'ok' | 'fail';
  let topicsMode: 'ok' | 'fail';
  let tagsMode: 'ok' | 'fail';

  beforeEach(() => {
    datasetsMode = 'ok';
    topicsMode = 'ok';
    tagsMode = 'ok';

    const adapter: jasmine.SpyObj<DatasetAdapter> = jasmine.createSpyObj(
      'DatasetAdapter',
      ['list', 'listTopics', 'getById'],
    );
    adapter.list.and.callFake((filters?: DatasetFilters) => {
      if (filters) {
        return of([]);
      }
      return datasetsMode === 'fail'
        ? throwError(() => new Error('datasets down'))
        : of([published]);
    });
    adapter.listTopics.and.callFake((): Observable<DatasetTopic[]> =>
      topicsMode === 'fail'
        ? throwError(() => new Error('topics down'))
        : of([topic]),
    );

    const api = jasmine.createSpyObj<Pick<ApiService, 'get'>>('ApiService', [
      'get',
    ]);
    api.get.and.callFake(<T>(path: string): Observable<T> => {
      if (path !== '/v1/dataset/tags/') {
        return of([]) as Observable<T>;
      }
      return (
        tagsMode === 'fail'
          ? throwError(() => new Error('tags down'))
          : of([tag])
      ) as Observable<T>;
    });

    TestBed.configureTestingModule({
      providers: [
        DatasetCatalogStore,
        { provide: DATASET_ADAPTER, useValue: adapter },
        { provide: ApiService, useValue: api },
      ],
    });
    store = TestBed.inject(DatasetCatalogStore);
  });

  it('loads facets again after a datasets failure', () => {
    datasetsMode = 'fail';
    store.refreshCatalog();
    const failed = store.facetLoadState();
    expect(failed.status).toBe('error');
    if (failed.status === 'error') {
      expect(failed.message).toContain('datasets down');
    }

    datasetsMode = 'ok';
    store.refreshCatalog();
    expect(store.facetLoadState().status).toBe('success');
    expect(store.getTopics().map((item) => item.slug)).toContain('population');
  });

  it('loads facets again after a topics failure', () => {
    topicsMode = 'fail';
    store.refreshCatalog();
    expect(store.getTopics()).toEqual([]);
    expect(store.facetLoadState().status).toBe('error');

    topicsMode = 'ok';
    store.refreshCatalog();
    expect(store.facetLoadState().status).toBe('success');
    expect(store.getTopics().map((item) => item.slug)).toContain('population');
  });

  it('keeps tags unchanged when the request fails and reloads them later', () => {
    tagsMode = 'ok';
    store.refreshCatalog();
    expect(store.tags()).toEqual([tag]);

    tagsMode = 'fail';
    store.refreshCatalog();
    expect(store.tags()).toEqual([tag]);
    const failed = store.facetLoadState();
    expect(failed.status).toBe('error');
    if (failed.status === 'error') {
      expect(failed.message).toContain('tags down');
    }

    tagsMode = 'ok';
    store.refreshCatalog();
    expect(store.facetLoadState().status).toBe('success');
    expect(store.tags()).toEqual([tag]);
  });
});
