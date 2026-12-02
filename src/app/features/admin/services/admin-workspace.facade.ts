import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { AuthService } from '@app/core/services/auth.service';
import { ToastService } from '@app/core/services/toast.service';
import {
  AdminDatasetDraft,
  DatasetBulkAction,
  DatasetBulkUploadItemInput,
  RecentBulkJob,
  StatusFilter,
} from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';
import { AdminBulkJobService } from '@app/features/admin/services/admin-bulk-job.service';
import { AdminQueueStore } from '@app/features/admin/services/admin-queue.store';
import { DatasetService } from '@app/features/discovery/services/dataset.service';

export interface AdminWorkspaceInitialState {
  status?: StatusFilter;
  q?: string;
  page?: number;
  datasetId?: string;
}

const ACTION_SUCCESS_MESSAGES: Record<string, string> = {
  submit: 'Submitted for review. An admin will approve or reject it.',
  approve: 'Dataset approved. You can now publish it.',
  reject: 'Dataset rejected. Update requirements and resubmit.',
  publish: 'Dataset published. It is now visible in Discovery.',
  unpublish: 'Dataset unpublished. It is no longer visible in Discovery.',
  restore: 'Dataset restored to the workspace.',
  transfer: 'Dataset ownership transferred.',
  bulk: 'Bulk action queued.',
  'bulk-upload': 'Bulk upload queued.',
};

@Injectable()
export class AdminWorkspaceFacade {
  private readonly workflow = inject(AdminDatasetWorkflowService);
  private readonly datasetService = inject(DatasetService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly bulkJobs = inject(AdminBulkJobService);
  private readonly queue = inject(AdminQueueStore);
  private readonly _actionLoading = signal('');
  private readonly _publishedId = signal('');
  private readonly _mutations = signal(0);
  private readonly _restorableId = signal<string | null>(null);

  readonly scope = this.queue.scope;
  readonly items = this.queue.items;
  readonly pagination = this.queue.pagination;
  readonly summary = this.queue.summary;
  readonly selectedRecord = this.queue.selectedRecord;
  readonly statusFilter = this.queue.statusFilter;
  readonly searchTerm = this.queue.searchTerm;
  readonly currentPage = this.queue.currentPage;
  readonly queueLoading = this.queue.queueLoading;
  readonly queueError = this.queue.queueError;
  readonly summaryError = this.queue.summaryError;
  readonly actionLoading = this._actionLoading.asReadonly();
  readonly publishedId = this._publishedId.asReadonly();
  readonly mutations = this._mutations.asReadonly();
  readonly checkedIds = this.queue.checkedIds;
  readonly restorableId = this._restorableId.asReadonly();
  readonly bulkJobMessage = this.bulkJobs.bulkJobMessage;
  readonly recentBulkJobs = this.bulkJobs.recentBulkJobs;
  readonly recentBulkJobsLoading = this.bulkJobs.recentBulkJobsLoading;
  readonly selectedId = this.queue.selectedId;
  readonly checkedCount = this.queue.checkedCount;
  readonly allPageChecked = this.queue.allPageChecked;
  readonly statusCounts = this.queue.statusCounts;
  readonly hasActiveSearch = this.queue.hasActiveSearch;
  readonly hasNoDatasets = this.queue.hasNoDatasets;
  readonly pageRangeLabel = this.queue.pageRangeLabel;

  constructor() {
    this.bulkJobs.bind({
      setMessage: (message) => this.setMessage(message),
      showError: (error) => this.showError(error),
      refresh: () =>
        this.refreshAfterMutation({ datasetId: '', statusChanged: true }),
    });
  }

  init(initial?: AdminWorkspaceInitialState): void {
    this.queue.applyInitial(initial);
    this.queue.loadSummary();
    this.queue.load(initial?.datasetId);
    if (this.auth.canReviewDatasets()) {
      this.loadRecentBulkJobs();
    }
  }

  loadRecentBulkJobs(): void {
    this.bulkJobs.loadRecent();
  }

  resumeBulkJob(job: RecentBulkJob): void {
    this.bulkJobs.resume(job);
  }

  setStatusFilter(filter: StatusFilter): void {
    this.queue.setStatusFilter(filter);
  }

  search(term: string): void {
    this.queue.search(term);
  }

  goToPreviousPage(): void {
    this.queue.goToPreviousPage();
  }

  goToNextPage(): void {
    this.queue.goToNextPage();
  }

  selectDataset(id: string): void {
    this._publishedId.set('');
    this.queue
      .select(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: (error: unknown) => this.showError(error) });
  }

  clearSelection(): void {
    this.queue.clearSelection();
  }

  submit(id: string): void {
    this.runAction('submit', () => this.workflow.submitForReview(id), {
      datasetId: id,
      statusChanged: true,
    });
  }

  approve(id: string): void {
    this.runAction(
      'approve',
      () => this.workflow.reviewDataset(id, 'approve'),
      {
        datasetId: id,
        statusChanged: true,
      },
    );
  }

  reject(id: string): void {
    this.runAction('reject', () => this.workflow.reviewDataset(id, 'reject'), {
      datasetId: id,
      statusChanged: true,
    });
  }

  publish(id: string): void {
    this.runAction('publish', () => this.workflow.publishDataset(id), {
      datasetId: id,
      statusChanged: true,
      publishedId: id,
    });
  }

  unpublish(id: string): void {
    this.runAction('unpublish', () => this.workflow.unpublishDataset(id), {
      datasetId: id,
      statusChanged: true,
    });
  }

  restore(id: string): void {
    this.runAction('restore', () => this.workflow.restoreDataset(id), {
      datasetId: id,
      statusChanged: true,
      resetToAll: true,
    });
    this._restorableId.set(null);
  }

  transferOwner(id: string, newOwnerId: string): void {
    this.runAction(
      'transfer',
      () => this.workflow.transferOwner(id, newOwnerId),
      {
        datasetId: id,
      },
    );
  }

  toggleChecked(id: string): void {
    this.queue.toggleChecked(id);
  }

  toggleCheckAllOnPage(): void {
    this.queue.toggleCheckAllOnPage();
  }

  clearChecked(): void {
    this.queue.clearChecked();
  }

  runBulkAction(action: DatasetBulkAction, reason?: string): void {
    const datasetIds = this.queue.checkedDatasetIds();
    if (datasetIds.length === 0) {
      return;
    }
    if (action === 'reject' && !reason?.trim()) {
      this.toast.error('A reason is required when rejecting datasets.');
      return;
    }

    this._actionLoading.set('bulk');
    this.bulkJobs.clearMessage();
    this.workflow
      .runBulkAction(action, datasetIds, reason)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (job) => {
          this.clearChecked();
          this.setMessage(
            `Bulk ${action} queued for ${job.requested_count} dataset(s).`,
          );
          this.loadRecentBulkJobs();
          this.bulkJobs.pollAction(job.id);
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  runBulkUpload(
    items: DatasetBulkUploadItemInput[],
    options?: { publishAfterUpload?: boolean; reason?: string },
  ): void {
    if (items.length === 0) {
      return;
    }
    this._actionLoading.set('bulk-upload');
    this.bulkJobs.clearMessage();
    this.workflow
      .runBulkUpload(items, options)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (job) => {
          this.setMessage(`Bulk upload queued for ${job.total_count} file(s).`);
          this.loadRecentBulkJobs();
          this.bulkJobs.pollUpload(job.id);
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  dismissRestorable(): void {
    this._restorableId.set(null);
  }

  linkTag(id: string, tagName: string): void {
    this.linkTagWithOptions(id, { tagName });
  }

  linkTagWithOptions(
    id: string,
    options: { tagId?: string; tagName?: string },
  ): void {
    const tagId = options.tagId?.trim();
    const tagName = options.tagName?.trim();
    if (!tagId && !tagName) {
      return;
    }

    this._actionLoading.set('tag');
    const request$ = tagId
      ? this.workflow.linkTagById(id, tagId)
      : this.workflow.linkTagByName(
          id,
          tagName ?? '',
          this.auth.canReviewDatasets(),
        );

    request$
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.setMessage('Tag linked.');
          this.refreshAfterMutation({ datasetId: id });
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  onTagsChanged(id: string): void {
    this.refreshAfterMutation({ datasetId: id });
  }

  updateCategory(id: string, categoryId: string): void {
    const value = categoryId.trim();
    if (!value) {
      return;
    }
    this._actionLoading.set('category');
    this.workflow
      .updateDatasetCategory(id, value)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.setMessage('Topic updated.');
          this.refreshAfterMutation({ datasetId: id });
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  deleteDataset(id: string): void {
    this._actionLoading.set('delete');
    this.workflow
      .deleteDataset(id)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.queue.clearSelection();
          this._restorableId.set(id);
          this.queue.uncheck(id);
          this.toast.show({
            message: 'Dataset deleted.',
            variant: 'success',
            action: {
              label: 'Restore',
              handler: () => this.restore(id),
            },
          });
          this.refreshAfterMutation({ datasetId: '', statusChanged: true });
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  refreshDataset(id: string): void {
    this.refreshAfterMutation({ datasetId: id });
  }

  uploadFile(id: string, file: File): void {
    this._actionLoading.set('upload');
    this.workflow
      .uploadFile(id, file)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.setMessage(
            `Uploaded ${file.name}. Check readiness, then submit for review when complete.`,
          );
          this.refreshAfterMutation({ datasetId: id });
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  createDraft(draft: AdminDatasetDraft, file: File | null): Observable<string> {
    this._actionLoading.set('create');
    const allowTagCreate = this.auth.canReviewDatasets();
    const create$ = this.workflow.createDraftWithMetadata(
      draft,
      allowTagCreate,
    );
    return new Observable<string>((subscriber) => {
      create$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (id) => {
          const finish = () => {
            this.setMessage(
              file
                ? 'Draft created and file uploaded. Complete any remaining requirements, then submit for review.'
                : 'Draft created. Upload a primary file, then submit for review.',
            );
            this._actionLoading.set('');
            this.refreshAfterMutation({ datasetId: id, resetToAll: true });
            subscriber.next(id);
            subscriber.complete();
          };

          if (!file) {
            finish();
            return;
          }
          this.workflow
            .uploadFile(id, file)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: () => finish(),
              error: (error: unknown) => {
                this._actionLoading.set('');
                this.showError(error);
                subscriber.error(error);
              },
            });
        },
        error: (error: unknown) => {
          this._actionLoading.set('');
          this.showError(error);
          subscriber.error(error);
        },
      });
    });
  }

  onMetadataSaved(datasetId: string): void {
    this.refreshAfterMutation({ datasetId });
  }

  refreshAfterMutation(opts: {
    datasetId: string;
    statusChanged?: boolean;
    resetToAll?: boolean;
    publishedId?: string;
  }): void {
    if (this.queue.scope === 'own') {
      this.queue.invalidateOwned();
    }
    if (opts.resetToAll) {
      this.queue.resetToAll();
    }
    if (opts.publishedId) {
      this._publishedId.set(opts.publishedId);
    }
    if (opts.statusChanged && this.queue.scope === 'all') {
      this.queue.loadSummary();
    }
    this.queue.load(opts.datasetId);
    this.datasetService.markCatalogStale();
    this._mutations.update((count) => count + 1);
  }

  loadSummary(): void {
    this.queue.loadSummary();
  }

  showError(error: unknown): void {
    const message = this.resolveErrorMessage(error);
    this.toast.error(message);
  }

  private setMessage(message: string): void {
    this.toast.success(message);
  }

  private setPublishMessage(message: string, datasetId: string): void {
    this.toast.show({
      message,
      variant: 'success',
      action: {
        label: 'View in Discovery',
        handler: () => void this.router.navigate(['/datasets', datasetId]),
      },
    });
  }

  private runAction(
    key: keyof typeof ACTION_SUCCESS_MESSAGES,
    action: () => Observable<void>,
    refresh: {
      datasetId: string;
      statusChanged?: boolean;
      publishedId?: string;
      resetToAll?: boolean;
    },
  ): void {
    this._actionLoading.set(key);
    action()
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          if (key === 'publish' && refresh.publishedId) {
            this.setPublishMessage(
              ACTION_SUCCESS_MESSAGES[key],
              refresh.publishedId,
            );
          } else {
            this.setMessage(ACTION_SUCCESS_MESSAGES[key]);
          }
          this.refreshAfterMutation(refresh);
        },
        error: (error: unknown) => this.showError(error),
      });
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
