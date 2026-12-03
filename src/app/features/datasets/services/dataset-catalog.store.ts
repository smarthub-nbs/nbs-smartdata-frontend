import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Observable,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';
import { environment } from '@env/environment';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import {
  Dataset,
  DatasetFilters,
  DatasetTagOption,
  DatasetTopic,
  EMPTY_DATASET_FILTERS,
} from '@app/features/datasets/models/dataset.model';
import {
  buildPublishedTopics,
  isPublishedDataset,
} from '@app/features/datasets/utils/dataset-topic.util';
import {
  AsyncState,
  errorState,
  idleState,
  loadingState,
  successState,
} from '@app/shared/models/async-state.model';

@Injectable({ providedIn: 'root' })
export class DatasetCatalogStore {
  private readonly adapter = inject(DATASET_ADAPTER);
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly datasets = signal<Dataset[]>([]);
  private readonly facetDatasets = signal<Dataset[]>([]);
  private readonly topicsState = signal<DatasetTopic[]>([]);
  private readonly tagsState = signal<DatasetTagOption[]>([]);
  private readonly filters = signal<DatasetFilters>({
    ...EMPTY_DATASET_FILTERS,
  });
  private readonly catalogState = signal<AsyncState<Dataset[]>>(idleState());
  private readonly catalogStale = signal(false);
  private readonly queryReload$ = new Subject<string>();
  private readonly catalogLoad$ = new Subject<CatalogLoadRequest>();
  private readonly facetLoad$ = new Subject<Observable<Dataset[]> | null>();
  private readonly facetState = signal<AsyncState<null>>(idleState());
  private catalogInitStarted = false;
  private unfilteredLoadInFlight = false;

  readonly topics = this.topicsState.asReadonly();
  readonly tags = this.tagsState.asReadonly();
  readonly activeFilters = this.filters.asReadonly();
  readonly catalogLoadState = this.catalogState.asReadonly();
  readonly facetLoadState = this.facetState.asReadonly();
  readonly filteredDatasets = computed(() => this.datasets());

  readonly regions = computed(() => [
    ...new Set(
      this.facetDatasets()
        .map((d) => d.region)
        .filter(Boolean),
    ),
  ]);

  readonly formats = computed(() => [
    ...new Set(
      this.facetDatasets()
        .map((d) => d.format)
        .filter((format): format is NonNullable<typeof format> =>
          Boolean(format),
        ),
    ),
  ]);

  readonly frequencies = computed(() => [
    ...new Set(
      this.facetDatasets()
        .map((d) => d.frequency)
        .filter((frequency): frequency is NonNullable<typeof frequency> =>
          Boolean(frequency),
        ),
    ),
  ]);

  readonly licenses = computed(() =>
    [
      ...new Set(
        this.facetDatasets()
          .map((d) => d.license)
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b)),
  );

  readonly publishers = computed(() =>
    [
      ...new Set(
        this.facetDatasets()
          .map((d) => d.publisher)
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b)),
  );

  readonly years = computed(() =>
    [
      ...new Set(
        this.facetDatasets()
          .map((d) => d.year)
          .filter((year): year is number => typeof year === 'number'),
      ),
    ]
      .sort((a, b) => b - a)
      .map(String),
  );

  constructor() {
    this.queryReload$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.loadCatalog());

    this.catalogLoad$
      .pipe(
        switchMap((request) => {
          this.catalogState.set(loadingState());
          const source = request.shared ?? this.adapter.list(request.filters);
          return source.pipe(
            map((datasets) => ({ datasets })),
            catchError((error: unknown) =>
              of({
                error: resolveErrorMessage(error, 'Failed to load datasets.'),
              }),
            ),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if ('error' in result) {
          this.catalogState.set(errorState(result.error));
          return;
        }

        this.datasets.update((existing) =>
          mergeCatalogDatasets(existing, result.datasets),
        );
        this.catalogState.set(successState(this.datasets()));
        this.catalogStale.set(false);
      });

    this.facetLoad$
      .pipe(
        tap(() => this.facetState.set(loadingState())),
        switchMap((shared) =>
          forkJoin({
            datasets: this.settle(
              shared ?? this.adapter.list(),
              'Failed to load datasets.',
            ),
            topics: this.settle(
              this.adapter.listTopics(),
              'Failed to load topics.',
            ),
            tags: environment.useMockApi
              ? of(settled<DatasetTagOption[]>([]))
              : this.settle(
                  this.api.get<DatasetTagOption[]>('/v1/dataset/tags/'),
                  'Failed to load tags.',
                ),
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ datasets, topics, tags }) => {
        if (datasets.value) {
          this.facetDatasets.update((existing) =>
            mergeCatalogDatasets(existing, datasets.value ?? []),
          );
        }
        if (topics.value) {
          this.topicsState.set(
            buildPublishedTopics(topics.value, this.facetDatasets()),
          );
        }
        if (tags.value) {
          const resolved = tags.value;
          this.tagsState.set(
            resolved.length > 0
              ? resolved
              : tagsFromDatasets(this.facetDatasets()),
          );
        }
        const message = [datasets.error, topics.error, tags.error]
          .filter((item): item is string => item !== null)
          .join(' ');
        this.facetState.set(message ? errorState(message) : successState(null));
      });
  }

  ensureCatalogLoaded(): void {
    if (this.catalogInitStarted) {
      return;
    }
    this.catalogInitStarted = true;
    if (isUnfiltered(this.filters())) {
      this.loadUnfilteredCatalog();
      return;
    }
    this.loadFacetCache();
    this.loadCatalog();
  }

  setFilters(partial: Partial<DatasetFilters>): void {
    const previous = this.filters();
    this.filters.update((current) => ({ ...current, ...partial }));

    if ('query' in partial && partial.query !== previous.query) {
      this.queryReload$.next(partial.query ?? '');
      return;
    }

    this.loadCatalog();
  }

  resetFilters(): void {
    this.filters.set({ ...EMPTY_DATASET_FILTERS });
    this.loadCatalog();
  }

  listDatasets(): Dataset[] {
    return this.datasets();
  }

  getSnapshot(limit?: number): Dataset[] {
    const all = this.datasets();
    if (limit === undefined) {
      return [...all];
    }
    return all.slice(0, Math.max(0, limit));
  }

  listByIds(ids: string[]): Dataset[] {
    const byId = new Map(
      this.datasets().map((dataset) => [dataset.id, dataset]),
    );
    return ids
      .map((id) => byId.get(id))
      .filter((dataset): dataset is Dataset => dataset !== undefined);
  }

  getById(id: string): Dataset | undefined {
    return this.datasets().find((d) => d.id === id);
  }

  getTopic(slug: string): DatasetTopic | undefined {
    return this.topicsState().find((t) => t.slug === slug);
  }

  getTopics(): DatasetTopic[] {
    return this.topicsState();
  }

  getByTopic(slug: string): Dataset[] {
    return this.datasets().filter((d) => d.topicSlug === slug);
  }

  search(query: string): Dataset[] {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return [];
    }
    return this.datasets().filter((dataset) => {
      const haystack = [
        dataset.title,
        dataset.description,
        dataset.topicName,
        dataset.region,
        ...dataset.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }

  markCatalogStale(): void {
    this.catalogStale.set(true);
  }

  refreshCatalogIfStale(): void {
    if (!this.catalogStale()) {
      return;
    }
    this.refreshCatalog();
  }

  refreshCatalog(): void {
    if (isUnfiltered(this.filters())) {
      this.loadUnfilteredCatalog();
      return;
    }
    this.loadFacetCache();
    this.loadCatalog();
  }

  searchCatalog(query: string): Observable<Dataset[]> {
    const filters = { ...EMPTY_DATASET_FILTERS, query };
    return this.adapter.list(filters).pipe(
      tap((datasets) => {
        datasets.forEach((dataset) => this.mergeRecord(dataset));
      }),
    );
  }

  /** Published rows enter the catalog. Unpublished rows are removed. */
  mergeRecord(dataset: Dataset): void {
    if (!isPublishedDataset(dataset)) {
      this.removeFromCatalog(dataset.id);
      return;
    }

    const apply = (items: Dataset[]) => {
      const index = items.findIndex((item) => item.id === dataset.id);
      if (index < 0) {
        return [...items, dataset];
      }
      return items.map((item) =>
        item.id === dataset.id ? mergeDatasetRecord(item, dataset) : item,
      );
    };

    this.datasets.update(apply);
    this.facetDatasets.update(apply);
  }

  private loadUnfilteredCatalog(): void {
    if (this.unfilteredLoadInFlight) {
      return;
    }
    this.unfilteredLoadInFlight = true;
    const shared = this.adapter.list().pipe(
      finalize(() => {
        this.unfilteredLoadInFlight = false;
      }),
      shareReplay(1),
    );
    this.catalogLoad$.next({ filters: { ...this.filters() }, shared });
    this.facetLoad$.next(shared);
  }

  private loadFacetCache(): void {
    this.facetLoad$.next(null);
  }

  private settle<T>(
    source: Observable<T>,
    fallback: string,
  ): Observable<Settled<T>> {
    return source.pipe(
      map((value) => settled(value)),
      catchError((error: unknown) =>
        of({ value: null, error: resolveErrorMessage(error, fallback) }),
      ),
    );
  }

  private loadCatalog(): void {
    this.catalogLoad$.next({ filters: { ...this.filters() } });
  }

  private removeFromCatalog(id: string): void {
    const drop = (items: Dataset[]) => items.filter((item) => item.id !== id);
    this.datasets.update(drop);
    this.facetDatasets.update(drop);
  }
}

function mergeCatalogDatasets(
  existing: Dataset[],
  incoming: Dataset[],
): Dataset[] {
  const byId = new Map(existing.map((dataset) => [dataset.id, dataset]));
  return incoming.filter(isPublishedDataset).map((dataset) => {
    const previous = byId.get(dataset.id);
    return previous ? mergeDatasetRecord(previous, dataset) : dataset;
  });
}

function tagsFromDatasets(datasets: Dataset[]): DatasetTagOption[] {
  const bySlug = new Map<string, DatasetTagOption>();
  for (const dataset of datasets) {
    for (const keyword of dataset.keywords) {
      const slug = keyword
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
      if (!slug || bySlug.has(slug)) {
        continue;
      }
      bySlug.set(slug, { id: slug, name: keyword, slug });
    }
  }
  return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Catalog list payloads omit metadata/files. Keep richer detail fields when a
 * shallower list refresh would otherwise wipe them.
 */
function mergeDatasetRecord(existing: Dataset, incoming: Dataset): Dataset {
  const incomingHasDetail = Boolean(
    incoming.primaryFileId || incoming.metadataId,
  );
  const existingHasDetail = Boolean(
    existing.primaryFileId || existing.metadataId,
  );

  if (existingHasDetail && !incomingHasDetail) {
    return {
      ...incoming,
      primaryFileId: existing.primaryFileId,
      metadataId: existing.metadataId,
      title: existing.title,
      description: existing.description,
      year: existing.year,
      frequency: existing.frequency,
      region: existing.region,
      publisher: existing.publisher,
      license: existing.license,
      keywords:
        existing.keywords.length > 0 ? existing.keywords : incoming.keywords,
      format: existing.format,
      recordCount: existing.recordCount || incoming.recordCount,
      status: incoming.status ?? existing.status,
      updatedAt: incoming.updatedAt || existing.updatedAt,
      versions: incoming.versions?.length
        ? incoming.versions
        : existing.versions,
      fileName: existing.fileName,
      fileSize: existing.fileSize,
    };
  }

  return {
    ...existing,
    ...incoming,
    primaryFileId: incoming.primaryFileId ?? existing.primaryFileId,
    metadataId: incoming.metadataId ?? existing.metadataId,
    recordCount: incoming.recordCount || existing.recordCount,
    keywords:
      incoming.keywords.length > 0 ? incoming.keywords : existing.keywords,
    versions: incoming.versions?.length ? incoming.versions : existing.versions,
    fileName: incoming.fileName || existing.fileName,
    fileSize: incoming.fileSize ?? existing.fileSize,
  };
}

function resolveErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

interface CatalogLoadRequest {
  filters: DatasetFilters;
  shared?: Observable<Dataset[]>;
}

function isUnfiltered(filters: DatasetFilters): boolean {
  return (Object.keys(EMPTY_DATASET_FILTERS) as (keyof DatasetFilters)[]).every(
    (key) => filters[key] === EMPTY_DATASET_FILTERS[key],
  );
}

interface Settled<T> {
  value: T | null;
  error: string | null;
}

function settled<T>(value: T): Settled<T> {
  return { value, error: null };
}
