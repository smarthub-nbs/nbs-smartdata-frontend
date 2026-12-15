import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, forkJoin, switchMap, takeWhile, tap, timer } from 'rxjs';
import { ToastService } from '@app/core/services/toast.service';
import { RecentBulkJob } from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';

interface BulkJobHooks {
  setMessage: (message: string) => void;
  showError: (error: unknown) => void;
  refresh: () => void;
}

@Injectable()
export class AdminBulkJobService {
  private readonly workflow = inject(AdminDatasetWorkflowService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _message = signal<string | null>(null);
  private readonly _recent = signal<RecentBulkJob[]>([]);
  private readonly _recentLoading = signal(false);
  private hooks: BulkJobHooks | null = null;

  readonly bulkJobMessage = this._message.asReadonly();
  readonly recentBulkJobs = this._recent.asReadonly();
  readonly recentBulkJobsLoading = this._recentLoading.asReadonly();

  bind(hooks: BulkJobHooks): void {
    this.hooks = hooks;
  }

  loadRecent(): void {
    this._recentLoading.set(true);
    forkJoin({
      actions: this.workflow.listBulkActionJobs(1, 8),
      uploads: this.workflow.listBulkUploadJobs(1, 8),
    })
      .pipe(
        finalize(() => this._recentLoading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ actions, uploads }) => {
          const actionJobs: RecentBulkJob[] = actions.items.map((job) => ({
            kind: 'action',
            id: job.id,
            status: job.status,
            label: `Bulk ${job.action}`,
            processedCount: job.processed_count,
            totalCount: job.requested_count,
            failedCount: job.failed_count,
            createdAt: job.created_at,
          }));
          const uploadJobs: RecentBulkJob[] = uploads.items.map((job) => ({
            kind: 'upload',
            id: job.id,
            status: job.status,
            label: 'Bulk upload',
            processedCount: job.processed_count,
            totalCount: job.total_count,
            failedCount: job.failed_count,
            createdAt: job.created_at,
          }));
          this._recent.set(
            [...actionJobs, ...uploadJobs]
              .sort(
                (a, b) =>
                  new Date(b.createdAt).getTime() -
                  new Date(a.createdAt).getTime(),
              )
              .slice(0, 10),
          );
        },
        error: () => {
          this._recent.set([]);
        },
      });
  }

  resume(job: RecentBulkJob): void {
    if (job.status !== 'queued' && job.status !== 'running') {
      return;
    }
    this._message.set(null);
    if (job.kind === 'action') {
      this.pollAction(job.id);
      return;
    }
    this.pollUpload(job.id);
  }

  clearMessage(): void {
    this._message.set(null);
  }

  pollAction(jobId: string): void {
    timer(0, 2000)
      .pipe(
        switchMap(() => this.workflow.getBulkActionJob(jobId)),
        tap((job) => {
          if (job.status === 'queued' || job.status === 'running') {
            this._message.set(
              `Bulk ${job.action}: ${job.status} (${job.processed_count}/${job.requested_count})`,
            );
          }
        }),
        takeWhile(
          (job) => job.status === 'queued' || job.status === 'running',
          true,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (job) => {
          if (job.status === 'queued' || job.status === 'running') {
            return;
          }
          this._message.set(null);
          if (job.status === 'completed') {
            this.hooks?.setMessage(
              `Bulk ${job.action} finished: ${job.processed_count} processed, ${job.failed_count} failed.`,
            );
          } else {
            this.toast.error(job.error || `Bulk ${job.action} failed.`);
          }
          this.loadRecent();
          this.hooks?.refresh();
        },
        error: (error: unknown) => {
          this._message.set(null);
          this.hooks?.showError(error);
        },
      });
  }

  pollUpload(jobId: string): void {
    timer(0, 2000)
      .pipe(
        switchMap(() => this.workflow.getBulkUploadJob(jobId)),
        tap((job) => {
          if (job.status === 'queued' || job.status === 'running') {
            this._message.set(
              `Bulk upload: ${job.status} (${job.processed_count}/${job.total_count})`,
            );
          }
        }),
        takeWhile(
          (job) => job.status === 'queued' || job.status === 'running',
          true,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (job) => {
          if (job.status === 'queued' || job.status === 'running') {
            return;
          }
          this._message.set(null);
          if (job.status === 'completed') {
            this.hooks?.setMessage(
              `Bulk upload finished: ${job.processed_count} processed, ${job.failed_count} failed.`,
            );
          } else {
            this.toast.error(job.error || 'Bulk upload failed.');
          }
          this.loadRecent();
          this.hooks?.refresh();
        },
        error: (error: unknown) => {
          this._message.set(null);
          this.hooks?.showError(error);
        },
      });
  }
}
