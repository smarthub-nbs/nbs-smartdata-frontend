import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { AuthService } from '@app/core/auth/auth.service';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import { Dataset } from '@app/features/datasets/models/dataset.model';
import { DatasetCatalogStore } from '@app/features/datasets/services/dataset-catalog.store';
import { isPublishedDataset } from '@app/features/datasets/utils/dataset-topic.util';
import {
  AsyncState,
  errorState,
  idleState,
  loadingState,
  successState,
} from '@app/shared/models/async-state.model';

@Injectable({ providedIn: 'root' })
export class DatasetDetailCacheStore {
  private readonly adapter = inject(DATASET_ADAPTER);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(DatasetCatalogStore);

  private readonly detailState = signal<AsyncState<Dataset>>(idleState());

  readonly detailLoadState = this.detailState.asReadonly();

  /** Published catalog row, or an unpublished row the current user may manage. */
  visibleDataset(id: string): Dataset | undefined {
    const published = this.catalog.getById(id);
    if (published) {
      return published;
    }
    const detail = this.loadedDetail(id);
    if (!detail || !this.canViewDataset(detail)) {
      return undefined;
    }
    return detail;
  }

  loadDatasetById(id: string): Observable<Dataset> {
    this.detailState.set(loadingState());

    return this.adapter.getById(id).pipe(
      tap({
        next: (dataset) => {
          this.catalog.mergeRecord(dataset);
          this.detailState.set(successState(dataset));
        },
        error: (error: unknown) => {
          this.detailState.set(
            errorState(resolveErrorMessage(error, 'Failed to load dataset.')),
          );
        },
      }),
    );
  }

  patchLocalDataset(id: string, patch: Partial<Dataset>): void {
    const current = this.catalog.getById(id) ?? this.loadedDetail(id);
    if (!current) {
      return;
    }
    const next = { ...current, ...patch };
    this.catalog.mergeRecord(next);
    const state = this.detailState();
    if (state.status === 'success' && state.data.id === id) {
      this.detailState.set(successState(next));
    }
  }

  patchRecordCountFromPreview(id: string, totalRows: number | null): void {
    if (totalRows === null || totalRows <= 0) {
      return;
    }
    const current = this.catalog.getById(id) ?? this.loadedDetail(id);
    if (!current || current.recordCount === totalRows) {
      return;
    }
    this.patchLocalDataset(id, { recordCount: totalRows });
  }

  private loadedDetail(id: string): Dataset | undefined {
    const state = this.detailState();
    return state.status === 'success' && state.data.id === id
      ? state.data
      : undefined;
  }

  private canViewDataset(dataset: Dataset): boolean {
    if (isPublishedDataset(dataset)) {
      return true;
    }
    if (this.auth.canSeeAllDatasets()) {
      return true;
    }
    const userId = this.auth.user()?.id;
    return Boolean(userId && dataset.ownerId && dataset.ownerId === userId);
  }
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
