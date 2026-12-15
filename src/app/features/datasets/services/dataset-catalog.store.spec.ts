import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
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

const arusha: Dataset = {
  ...published,
  id: 'ds-2',
  title: 'Arusha population',
  region: 'Arusha',
};

describe('DatasetCatalogStore initial load', () => {
  let store: DatasetCatalogStore;
  let adapter: jasmine.SpyObj<DatasetAdapter>;

  beforeEach(() => {
    adapter = jasmine.createSpyObj('DatasetAdapter', [
      'list',
      'listTopics',
      'getById',
    ]);
    adapter.list.and.returnValue(of([published, arusha]));
    adapter.listTopics.and.returnValue(of([topic]));

    const api = jasmine.createSpyObj<Pick<ApiService, 'get'>>('ApiService', [
      'get',
    ]);
    api.get.and.returnValue(of([tag]));

    TestBed.configureTestingModule({
      providers: [
        DatasetCatalogStore,
        { provide: DATASET_ADAPTER, useValue: adapter },
        { provide: ApiService, useValue: api },
      ],
    });
    store = TestBed.inject(DatasetCatalogStore);
  });

  it('loads the published list once and fills the catalog and facets', () => {
    store.ensureCatalogLoaded();

    expect(adapter.list).toHaveBeenCalledTimes(1);
    expect(adapter.list).toHaveBeenCalledWith();
    expect(store.listDatasets().map((item) => item.id)).toEqual([
      'ds-1',
      'ds-2',
    ]);
    expect(store.regions()).toEqual(['National', 'Arusha']);
    expect(store.catalogLoadState().status).toBe('success');
    expect(store.facetLoadState().status).toBe('success');
    expect(adapter.listTopics).toHaveBeenCalledTimes(1);
    expect(store.getTopics().map((item) => item.slug)).toEqual(['population']);
    expect(store.tags()).toEqual([tag]);
  });

  it('keeps facet options when a filtered catalog request returns a subset', () => {
    store.ensureCatalogLoaded();
    adapter.list.calls.reset();
    adapter.list.and.callFake((filters?: DatasetFilters) =>
      of(filters?.region === 'Arusha' ? [arusha] : [published, arusha]),
    );

    store.setFilters({ region: 'Arusha' });

    expect(adapter.list).toHaveBeenCalledTimes(1);
    expect(store.listDatasets().map((item) => item.id)).toEqual(['ds-2']);
    expect(store.regions()).toEqual(['National', 'Arusha']);
  });

  it('refreshes the catalog and facets from one unfiltered list', () => {
    store.ensureCatalogLoaded();
    adapter.list.calls.reset();
    const updated: Dataset = { ...published, title: 'Population revised' };
    adapter.list.and.returnValue(of([updated]));

    store.refreshCatalog();

    expect(adapter.list).toHaveBeenCalledTimes(1);
    expect(store.listDatasets().map((item) => item.title)).toEqual([
      'Population revised',
    ]);
    expect(store.regions()).toEqual(['National']);
    expect(store.catalogLoadState().status).toBe('success');
    expect(store.facetLoadState().status).toBe('success');
  });

  it('records an error when the shared list fails and recovers on refresh', () => {
    adapter.list.and.returnValue(throwError(() => new Error('datasets down')));

    store.ensureCatalogLoaded();

    expect(adapter.list).toHaveBeenCalledTimes(1);
    const catalogState = store.catalogLoadState();
    const facetState = store.facetLoadState();
    expect(catalogState.status).toBe('error');
    expect(facetState.status).toBe('error');
    if (catalogState.status === 'error') {
      expect(catalogState.message).toContain('datasets down');
    }
    if (facetState.status === 'error') {
      expect(facetState.message).toContain('datasets down');
    }

    adapter.list.and.returnValue(of([published]));
    store.refreshCatalog();

    expect(store.catalogLoadState().status).toBe('success');
    expect(store.facetLoadState().status).toBe('success');
    expect(store.listDatasets().map((item) => item.id)).toEqual(['ds-1']);
    expect(store.regions()).toEqual(['National']);
  });

  it('issues one list request when startup refresh finds a stale catalog', () => {
    const pending = new Subject<Dataset[]>();
    adapter.list.and.returnValue(pending.asObservable());

    store.markCatalogStale();
    store.ensureCatalogLoaded();
    store.refreshCatalogIfStale();

    expect(adapter.list).toHaveBeenCalledTimes(1);
    expect(pending.observed).toBeTrue();

    pending.next([published]);
    pending.complete();

    expect(store.listDatasets().map((item) => item.id)).toEqual(['ds-1']);
    expect(store.regions()).toEqual(['National']);
    expect(store.catalogLoadState().status).toBe('success');

    adapter.list.calls.reset();
    adapter.list.and.returnValue(of([arusha]));
    store.refreshCatalog();

    expect(adapter.list).toHaveBeenCalledTimes(1);
    expect(store.listDatasets().map((item) => item.id)).toEqual(['ds-2']);
  });

  it('does not let a slower unfiltered response replace a newer filtered catalog', () => {
    const slow = new Subject<Dataset[]>();
    adapter.list.and.callFake((filters?: DatasetFilters) => {
      if (!filters) {
        return slow.asObservable();
      }
      return of(filters.region === 'Arusha' ? [arusha] : [published, arusha]);
    });

    store.ensureCatalogLoaded();
    store.setFilters({ region: 'Arusha' });

    expect(store.listDatasets().map((item) => item.id)).toEqual(['ds-2']);

    slow.next([published, arusha]);
    slow.complete();

    expect(store.listDatasets().map((item) => item.id)).toEqual(['ds-2']);
    expect(store.regions()).toEqual(['National', 'Arusha']);
  });
});
