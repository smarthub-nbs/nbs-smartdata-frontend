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
  debounceTime,
  distinctUntilChanged,
  of,
  tap,
} from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { AuthService } from '@app/core/services/auth.service';
import {
  ADMIN_QUEUE_PAGE_SIZE,
  AdminDatasetQueueParams,
  AdminDatasetQueuePagination,
  AdminDatasetQueueResponse,
  AdminDatasetQueueSummary,
  AdminDatasetRecord,
  AdminQueueScope,
  EMPTY_QUEUE_PAGINATION,
  EMPTY_QUEUE_SUMMARY,
  StatusCounts,
  StatusFilter,
} from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';

@Injectable()
export class AdminQueueStore {
  private readonly workflow = inject(AdminDatasetWorkflowService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchInputs = new Subject<string>();
  private ownedRecords: AdminDatasetRecord[] | null = null;
  private requestId = 0;

  readonly scope: AdminQueueScope = this.auth.canSeeAllDatasets()
    ? 'all'
    : 'own';

  private readonly _items = signal<AdminDatasetRecord[]>([]);
  private readonly _pagination = signal<AdminDatasetQueuePagination>(
    EMPTY_QUEUE_PAGINATION,
  );
  private readonly _summary =
    signal<AdminDatasetQueueSummary>(EMPTY_QUEUE_SUMMARY);
  private readonly _selectedRecord = signal<AdminDatasetRecord | null>(null);
  private readonly _statusFilter = signal<StatusFilter>('all');
  private readonly _searchTerm = signal('');
  private readonly _currentPage = signal(1);
  private readonly _queueLoading = signal(true);
  private readonly _queueError = signal<string | null>(null);
  private readonly _summaryError = signal<string | null>(null);
  private readonly _checkedIds = signal<string[]>([]);

  readonly items = this._items.asReadonly();
  readonly pagination = this._pagination.asReadonly();
  readonly summary = this._summary.asReadonly();
  readonly selectedRecord = this._selectedRecord.asReadonly();
  readonly statusFilter = this._statusFilter.asReadonly();
  readonly searchTerm = this._searchTerm.asReadonly();
  readonly currentPage = this._currentPage.asReadonly();
  readonly queueLoading = this._queueLoading.asReadonly();
  readonly queueError = this._queueError.asReadonly();
  readonly summaryError = this._summaryError.asReadonly();
  readonly checkedIds = this._checkedIds.asReadonly();
  readonly selectedId = computed(() => this._selectedRecord()?.id ?? '');
  readonly checkedCount = computed(() => this._checkedIds().length);
  readonly allPageChecked = computed(() => {
    const items = this._items();
    if (items.length === 0) {
      return false;
    }
    const checked = new Set(this._checkedIds());
    return items.every((item) => checked.has(item.id));
  });
  readonly statusCounts = computed<StatusCounts>(() => {
    const summary = this._summary();
    return {
      all: summary.total,
      draft: summary.draft,
      in_review: summary.in_review,
      approved: summary.approved,
      rejected: summary.rejected,
      published: summary.published,
    };
  });
  readonly hasActiveSearch = computed(
    () => this._searchTerm().trim().length > 0,
  );
  readonly hasNoDatasets = computed(
    () =>
      this.statusCounts().all === 0 &&
      this._items().length === 0 &&
      this._statusFilter() === 'all' &&
      !this.hasActiveSearch(),
  );
  readonly pageRangeLabel = computed(() => {
    const total = this._pagination().totalItems;
    if (total === 0) {
      return '0 results';
    }
    const { page, pageSize } = this._pagination();
    const start = (page - 1) * pageSize + 1;
    const end = Math.min(page * pageSize, total);
    return `${start}–${end} of ${total}`;
  });

  constructor() {
    this.searchInputs
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this._currentPage.set(1);
        this.load();
      });
  }

  applyInitial(initial?: {
    status?: StatusFilter;
    q?: string;
    page?: number;
  }): void {
    if (initial?.status) {
      this._statusFilter.set(initial.status);
    }
    if (initial?.q) {
      this._searchTerm.set(initial.q);
    }
    if (initial?.page && initial.page > 0) {
      this._currentPage.set(initial.page);
    }
  }

  setStatusFilter(filter: StatusFilter): void {
    if (filter === this._statusFilter()) {
      return;
    }
    this._statusFilter.set(filter);
    this._currentPage.set(1);
    this.load();
  }

  search(term: string): void {
    this._searchTerm.set(term);
    this.searchInputs.next(term);
  }

  goToPreviousPage(): void {
    const page = Math.max(1, this._currentPage() - 1);
    if (page === this._currentPage()) {
      return;
    }
    this._currentPage.set(page);
    this.load();
  }

  goToNextPage(): void {
    const page = Math.min(
      this._pagination().totalPages,
      this._currentPage() + 1,
    );
    if (page === this._currentPage()) {
      return;
    }
    this._currentPage.set(page);
    this.load();
  }

  select(id: string): Observable<AdminDatasetRecord> {
    const onPage = this._items().find((item) => item.id === id) ?? null;
    if (onPage) {
      this._selectedRecord.set(onPage);
      return of(onPage);
    }
    return this.workflow
      .getDataset(id)
      .pipe(tap((record) => this._selectedRecord.set(record)));
  }

  clearSelection(): void {
    this._selectedRecord.set(null);
  }

  toggleChecked(id: string): void {
    this._checkedIds.update((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }

  toggleCheckAllOnPage(): void {
    const pageIds = this._items().map((item) => item.id);
    if (this.allPageChecked()) {
      this._checkedIds.update((ids) =>
        ids.filter((id) => !pageIds.includes(id)),
      );
      return;
    }
    this._checkedIds.update((ids) => [...new Set([...ids, ...pageIds])]);
  }

  clearChecked(): void {
    this._checkedIds.set([]);
  }

  uncheck(id: string): void {
    this._checkedIds.update((ids) => ids.filter((item) => item !== id));
  }

  checkedDatasetIds(): string[] {
    return this._checkedIds();
  }

  invalidateOwned(): void {
    this.ownedRecords = null;
  }

  resetToAll(): void {
    this._statusFilter.set('all');
    this._currentPage.set(1);
  }

  loadSummary(): void {
    if (this.scope !== 'all') {
      return;
    }
    this._summaryError.set(null);
    this.workflow
      .getAdminQueueSummary()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary) => this._summary.set(summary),
        error: (error: unknown) =>
          this._summaryError.set(this.resolveErrorMessage(error)),
      });
  }

  load(selectId?: string): void {
    const requestId = ++this.requestId;
    this._queueLoading.set(true);
    this._queueError.set(null);

    const source: Observable<AdminDatasetQueueResponse | AdminDatasetRecord[]> =
      this.scope === 'all'
        ? this.workflow.listAdminQueue(this.params())
        : this.ensureOwned();

    source.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        if (requestId !== this.requestId) {
          return;
        }
        if (this.scope === 'all') {
          this.applyServerResponse(
            result as AdminDatasetQueueResponse,
            selectId,
          );
        } else {
          this.applyOwned(result as AdminDatasetRecord[], selectId);
        }
        this._queueLoading.set(false);
      },
      error: (error: unknown) => {
        if (requestId !== this.requestId) {
          return;
        }
        this._queueError.set(this.resolveErrorMessage(error));
        this._queueLoading.set(false);
      },
    });
  }

  private ensureOwned(): Observable<AdminDatasetRecord[]> {
    if (this.ownedRecords) {
      return of(this.ownedRecords);
    }
    return this.workflow
      .listOwnedQueue()
      .pipe(tap((records) => (this.ownedRecords = records)));
  }

  private applyServerResponse(
    response: AdminDatasetQueueResponse,
    selectId?: string,
  ): void {
    this._items.set(response.items);
    this._pagination.set(response.pagination);
    this._currentPage.set(response.pagination.page);
    this.resolveSelection(response.items, selectId);
  }

  private applyOwned(records: AdminDatasetRecord[], selectId?: string): void {
    this._summary.set(this.countByStatus(records));
    const filtered = this.filterOwned(records);
    const pageSize = ADMIN_QUEUE_PAGE_SIZE;
    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const page = Math.min(this._currentPage(), totalPages);
    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize);
    this._items.set(items);
    this._currentPage.set(page);
    this._pagination.set({
      page,
      pageSize,
      totalPages,
      totalItems,
      hasPrevious: page > 1,
      hasNext: page < totalPages,
      next: null,
      previous: null,
    });
    this.resolveSelection(items, selectId);
  }

  private resolveSelection(
    items: AdminDatasetRecord[],
    selectId?: string,
  ): void {
    const targetId = selectId ?? this.selectedId();
    if (targetId) {
      const onPage = items.find((item) => item.id === targetId) ?? null;
      if (onPage) {
        this._selectedRecord.set(onPage);
        return;
      }
      if (!this._selectedRecord() || selectId) {
        this.workflow
          .getDataset(targetId)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (record) => this._selectedRecord.set(record),
            error: () => this._selectedRecord.set(null),
          });
      }
      return;
    }
    this._selectedRecord.set(items[0] ?? null);
  }

  private filterOwned(records: AdminDatasetRecord[]): AdminDatasetRecord[] {
    const filter = this._statusFilter();
    const query = this._searchTerm().trim().toLowerCase();
    let rows = records;
    if (filter !== 'all') {
      rows = rows.filter((item) => item.status === filter);
    }
    if (query) {
      rows = rows.filter((item) => item.title.toLowerCase().includes(query));
    }
    return rows;
  }

  private countByStatus(
    records: AdminDatasetRecord[],
  ): AdminDatasetQueueSummary {
    const summary: AdminDatasetQueueSummary = { ...EMPTY_QUEUE_SUMMARY };
    for (const record of records) {
      summary.total++;
      summary[record.status]++;
    }
    return summary;
  }

  private params(): AdminDatasetQueueParams {
    const filter = this._statusFilter();
    return {
      q: this._searchTerm(),
      status: filter === 'all' ? undefined : filter,
      page: this._currentPage(),
      pageSize: ADMIN_QUEUE_PAGE_SIZE,
    };
  }

  private resolveErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return 'Request failed.';
  }
}
