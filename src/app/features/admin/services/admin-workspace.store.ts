import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { AuthService } from '@app/core/auth/auth.service';
import {
  AdminDatasetDraft,
  DatasetBulkAction,
  DatasetBulkUploadItemInput,
  RecentBulkJob,
  StatusFilter,
} from '@app/features/admin/models/admin-dataset.model';
import { AdminWorkspaceActions } from '@app/features/admin/services/admin-workspace-actions';
import { AdminBulkJobService } from '@app/features/admin/services/admin-bulk-job.service';
import { AdminQueueStore } from '@app/features/admin/services/admin-queue.store';

export interface AdminWorkspaceInitialState {
  status?: StatusFilter;
  q?: string;
  page?: number;
  datasetId?: string;
}

@Injectable()
export class AdminWorkspaceStore {
  private readonly actions = inject(AdminWorkspaceActions);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly bulkJobs = inject(AdminBulkJobService);
  private readonly queue = inject(AdminQueueStore);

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
  readonly actionLoading = this.actions.actionLoading;
  readonly publishedId = this.actions.publishedId;
  readonly mutations = this.actions.mutations;
  readonly checkedIds = this.queue.checkedIds;
  readonly restorableId = this.actions.restorableId;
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
    this.actions.clearPublishedId();
    this.queue
      .select(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: (error: unknown) => this.actions.showError(error) });
  }

  clearSelection(): void {
    this.queue.clearSelection();
  }

  submit(id: string): void {
    this.actions.submit(id);
  }

  approve(id: string, revision: string): void {
    this.actions.approve(id, revision);
  }

  reject(id: string): void {
    this.actions.reject(id);
  }

  publish(id: string): void {
    this.actions.publish(id);
  }

  unpublish(id: string): void {
    this.actions.unpublish(id);
  }

  restore(id: string): void {
    this.actions.restore(id);
  }

  transferOwner(id: string, newOwnerId: string): void {
    this.actions.transferOwner(id, newOwnerId);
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
    this.actions.runBulkAction(action, reason);
  }

  runBulkUpload(
    items: DatasetBulkUploadItemInput[],
    options?: { publishAfterUpload?: boolean; reason?: string },
  ): void {
    this.actions.runBulkUpload(items, options);
  }

  dismissRestorable(): void {
    this.actions.dismissRestorable();
  }

  linkTag(id: string, tagName: string): void {
    this.actions.linkTag(id, tagName);
  }

  linkTagWithOptions(
    id: string,
    options: { tagId?: string; tagName?: string },
  ): void {
    this.actions.linkTagWithOptions(id, options);
  }

  onTagsChanged(id: string): void {
    this.actions.onTagsChanged(id);
  }

  updateCategory(id: string, categoryId: string): void {
    this.actions.updateCategory(id, categoryId);
  }

  deleteDataset(id: string): void {
    this.actions.deleteDataset(id);
  }

  refreshDataset(id: string): void {
    this.actions.refreshDataset(id);
  }

  uploadFile(id: string, file: File): void {
    this.actions.uploadFile(id, file);
  }

  createDraft(draft: AdminDatasetDraft, file: File | null): Observable<string> {
    return this.actions.createDraft(draft, file);
  }

  onMetadataSaved(datasetId: string): void {
    this.actions.onMetadataSaved(datasetId);
  }

  refreshAfterMutation(opts: {
    datasetId: string;
    statusChanged?: boolean;
    resetToAll?: boolean;
    publishedId?: string;
  }): void {
    this.actions.refreshAfterMutation(opts);
  }

  loadSummary(): void {
    this.queue.loadSummary();
  }

  showError(error: unknown): void {
    this.actions.showError(error);
  }
}
