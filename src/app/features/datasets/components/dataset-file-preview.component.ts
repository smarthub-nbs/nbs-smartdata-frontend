import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  Observable,
  catchError,
  distinctUntilChanged,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import {
  Dataset,
  DatasetFilePreview,
} from '@app/features/datasets/models/dataset.model';
import { DatasetEnrichmentService } from '@app/features/datasets/services/dataset-enrichment.service';
import { GeoPlace, hasCensusGeography } from '@app/shared/geo/census-geo.util';
import {
  PREVIEW_PAGE_SIZE,
  columnsLookGeneric,
  placesFromPreview,
  previewColumnLabel,
  previewGeoQuery,
  previewHasNext,
  previewOffset,
  previewRangeLabel,
  previewTotalPages,
} from '@app/features/datasets/utils/dataset-preview.util';
import { formControlClasses } from '@shared/ui/utils/form-control-styles';

type PreviewCell = string | number | boolean | null;
type PreviewView = 'all' | 'regions';

interface PreviewRow {
  id: string;
  cells: Record<string, PreviewCell>;
}

interface PreviewQuery {
  page: number;
  view: PreviewView;
  regionKey: string;
}

type PreviewLoadState =
  | { status: 'empty' }
  | { status: 'success'; preview: DatasetFilePreview }
  | { status: 'error'; message: string };

const DEFAULT_QUERY: PreviewQuery = {
  page: 1,
  view: 'all',
  regionKey: '',
};

@Component({
  selector: 'app-dataset-file-preview',
  standalone: true,
  templateUrl: './dataset-file-preview.component.html',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetFilePreviewComponent {
  private readonly enrichment = inject(DatasetEnrichmentService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dataset = input.required<Dataset>();
  readonly totalRowsLoaded = output<number | null>();

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly columns = signal<string[]>([]);
  protected readonly rows = signal<PreviewRow[]>([]);
  protected readonly totalRows = signal<number | null>(null);
  protected readonly pageCount = signal<number | null>(null);
  protected readonly returnedRows = signal(0);
  protected readonly isCensus = signal(false);
  protected readonly regionOptions = signal<GeoPlace[]>([]);
  private readonly query = signal<PreviewQuery>(DEFAULT_QUERY);
  private readonly query$ = toObservable(this.query);

  protected readonly selectClass = formControlClasses({
    height: 'md',
    extra: 'min-h-11 w-full',
  });
  protected readonly page = computed(() => this.query().page);
  protected readonly view = computed(() => this.query().view);
  protected readonly regionKey = computed(() => this.query().regionKey);
  protected readonly selectedRegion = computed(
    () =>
      this.regionOptions().find((region) => region.key === this.regionKey()) ??
      null,
  );
  protected readonly filterHint = computed(() => {
    if (!this.isCensus() || this.view() === 'all') {
      return '';
    }
    const region = this.selectedRegion();
    if (region) {
      return `Councils in ${region.label} only. Other regions are hidden.`;
    }
    return 'Regions only. Choose a region to see its councils.';
  });

  protected readonly hasGenericColumns = computed(() =>
    columnsLookGeneric(this.columns()),
  );

  protected readonly offset = computed(() => previewOffset(this.page()));
  protected readonly hasPrevious = computed(() => this.page() > 1);
  protected readonly hasNext = computed(() =>
    previewHasNext(this.page(), this.returnedRows(), this.totalRows()),
  );
  protected readonly totalPages = computed(() =>
    previewTotalPages(this.page(), this.returnedRows(), this.totalRows()),
  );
  protected readonly showPager = computed(
    () => this.hasPrevious() || this.hasNext(),
  );
  protected readonly rangeLabel = computed(() =>
    previewRangeLabel(this.page(), this.returnedRows(), this.totalRows()),
  );

  constructor() {
    toObservable(this.dataset)
      .pipe(
        map((dataset) => dataset.primaryFileId ?? ''),
        distinctUntilChanged(),
        switchMap((fileId) => {
          this.query.set({ ...DEFAULT_QUERY });
          this.regionOptions.set([]);
          this.isCensus.set(false);
          this.columns.set([]);
          return this.query$.pipe(
            switchMap((query) => this.loadPreview(fileId, query)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => this.applyPreviewState(state));
  }

  protected onViewChange(event: Event): void {
    const value = this.selectValue(event);
    this.query.set({
      page: 1,
      view: value === 'all' ? 'all' : 'regions',
      regionKey: '',
    });
  }

  protected onRegionChange(event: Event): void {
    this.query.update((query) => ({
      ...query,
      page: 1,
      regionKey: this.selectValue(event),
    }));
  }

  protected goToPreviousPage(): void {
    if (!this.hasPrevious() || this.loading()) {
      return;
    }
    this.query.update((query) => ({ ...query, page: query.page - 1 }));
  }

  protected goToNextPage(): void {
    if (!this.hasNext() || this.loading()) {
      return;
    }
    this.query.update((query) => ({ ...query, page: query.page + 1 }));
  }

  protected columnLabel(column: string): string {
    return previewColumnLabel(column);
  }

  protected formatCell(
    value: string | number | boolean | null | undefined,
  ): string {
    if (value === null || value === undefined) {
      return '—';
    }
    return String(value);
  }

  private loadPreview(
    fileId: string,
    query: PreviewQuery,
  ): Observable<PreviewLoadState> {
    if (!fileId) {
      return of<PreviewLoadState>({ status: 'empty' });
    }

    this.loading.set(true);
    this.error.set(null);
    const offset = previewOffset(query.page);
    const knownCensus = this.columns().length > 0;

    const resolved$ = knownCensus
      ? of(this.isCensus())
      : this.enrichment.getFilePreview(fileId, { limit: 1 }).pipe(
          map((probe) => {
            const census = hasCensusGeography(probe.columns);
            this.isCensus.set(census);
            this.pageCount.set(probe.pageCount ?? null);
            this.totalRowsLoaded.emit(
              probe.pageCount == null ? probe.totalRows : null,
            );
            return census;
          }),
        );

    return resolved$.pipe(
      switchMap((census) => {
        if (!census) {
          return this.enrichment.getFilePreview(fileId, {
            limit: PREVIEW_PAGE_SIZE,
            offset,
          });
        }

        const geo = previewGeoQuery(query.view, query.regionKey);
        const table$ = this.enrichment.getFilePreview(fileId, {
          limit: PREVIEW_PAGE_SIZE,
          offset,
          ...geo,
        });
        if (query.view !== 'regions' || this.regionOptions().length > 0) {
          return table$;
        }
        if (geo.areaLevel === 'LVL3' && !geo.parentCode && offset === 0) {
          return table$.pipe(
            tap((preview) =>
              this.regionOptions.set(placesFromPreview(preview)),
            ),
          );
        }
        return this.enrichment
          .getFilePreview(fileId, {
            limit: PREVIEW_PAGE_SIZE,
            areaLevel: 'LVL3',
          })
          .pipe(
            tap((preview) =>
              this.regionOptions.set(placesFromPreview(preview)),
            ),
            switchMap(() => table$),
          );
      }),
      map((preview) => ({ status: 'success', preview }) as const),
      catchError((error: unknown) =>
        of<PreviewLoadState>({
          status: 'error',
          message: this.resolveErrorMessage(error),
        }),
      ),
    );
  }

  private applyPreviewState(state: PreviewLoadState): void {
    this.loading.set(false);

    if (state.status === 'empty') {
      this.error.set(null);
      this.columns.set([]);
      this.rows.set([]);
      this.totalRows.set(null);
      this.pageCount.set(null);
      this.returnedRows.set(0);
      this.totalRowsLoaded.emit(null);
      return;
    }

    if (state.status === 'error') {
      this.error.set(state.message);
      this.columns.set([]);
      this.rows.set([]);
      this.totalRows.set(null);
      this.pageCount.set(null);
      this.returnedRows.set(0);
      this.totalRowsLoaded.emit(null);
      return;
    }

    this.error.set(null);
    this.columns.set(state.preview.columns);
    this.rows.set(
      state.preview.rows.map((row, index) => ({
        id: String(state.preview.offset + index),
        cells: row,
      })),
    );
    this.totalRows.set(state.preview.totalRows);
    this.pageCount.set(state.preview.pageCount ?? null);
    this.returnedRows.set(state.preview.returnedRows);
  }

  private selectValue(event: Event): string {
    return event.target instanceof HTMLSelectElement ? event.target.value : '';
  }

  private resolveErrorMessage(error: unknown): string {
    return error instanceof Error && error.message
      ? error.message
      : 'Preview unavailable.';
  }
}
