import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { DatasetMetadataPanelComponent } from '@app/features/datasets/components/dataset-metadata-panel.component';
import { DatasetFilePreviewComponent } from '@app/features/datasets/components/dataset-file-preview.component';
import { DatasetPreviewChartComponent } from '@app/features/datasets/components/dataset-preview-chart.component';
import { DatasetUpdateHistoryComponent } from '@app/features/datasets/components/dataset-update-history.component';
import { DatasetDetailHeaderComponent } from '@app/features/datasets/components/dataset-detail-header.component';
import { DatasetDetailFallbackComponent } from '@app/features/datasets/components/dataset-detail-fallback.component';
import { AuthService } from '@app/core/auth/auth.service';
import { AccountService } from '@app/features/account';
import { DatasetService } from '@app/features/datasets';
import { DatasetDownloadMenuComponent } from '@app/features/datasets/components/dataset-download-menu.component';
import { RecommendedDatasetsComponent } from '@app/features/search';
import { PageStateComponent } from '@app/shared/ui/page-state/page-state.component';
import { DatasetDetailStore } from '@app/features/datasets/services/dataset-detail.store';

@Component({
  standalone: true,
  selector: 'app-dataset-detail-page',
  providers: [DatasetDetailStore],
  imports: [
    DatasetDetailHeaderComponent,
    DatasetDetailFallbackComponent,
    DatasetMetadataPanelComponent,
    DatasetFilePreviewComponent,
    DatasetPreviewChartComponent,
    DatasetUpdateHistoryComponent,
    RecommendedDatasetsComponent,
    DatasetDownloadMenuComponent,
    PageStateComponent,
  ],
  templateUrl: './dataset-detail-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly datasetService = inject(DatasetService);
  private readonly accountService = inject(AccountService);
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(DatasetDetailStore);

  private readonly datasetId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: '' },
  );

  protected readonly dataset = computed(() => {
    const id = this.datasetId();
    return id ? this.datasetService.visibleDataset(id) : undefined;
  });

  protected readonly isDatasetSaved = computed(() => {
    const id = this.datasetId();
    if (!id) {
      return false;
    }
    return this.accountService.savedDatasetIds().has(id);
  });

  protected readonly detailLoading = computed(() => {
    const id = this.datasetId();
    if (!id) {
      return false;
    }

    const state = this.datasetService.detailLoadState();
    if (state.status === 'loading') {
      return true;
    }
    if (state.status === 'success' && state.data.id === id) {
      return false;
    }
    if (state.status === 'error') {
      return false;
    }

    return true;
  });

  protected readonly detailError = computed(() => {
    const id = this.datasetId();
    if (!id) {
      return null;
    }
    const state = this.datasetService.detailLoadState();
    if (state.status === 'error' && !this.dataset()) {
      return state.message;
    }
    return null;
  });

  constructor() {
    this.datasetService.ensureCatalogLoaded();
    this.store.watchDatasetId(this.datasetId);
  }

  protected goToExplore(): void {
    const dataset = this.dataset();
    void this.router.navigate(['/explore'], {
      queryParams: dataset ? { indicator: dataset.id } : undefined,
    });
  }

  protected toggleSaveDataset(): void {
    const dataset = this.dataset();
    if (!dataset) {
      return;
    }

    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], {
        queryParams: { returnUrl: `/datasets/${dataset.id}` },
      });
      return;
    }

    this.accountService.toggleSavedDataset(dataset);
  }

  protected updateRecordCount(totalRows: number | null): void {
    const id = this.datasetId();
    if (id) {
      this.datasetService.patchRecordCountFromPreview(id, totalRows);
    }
  }
}
