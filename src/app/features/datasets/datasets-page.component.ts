import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '@app/core/auth/auth.service';
import { AccountService } from '@app/features/account';
import { DatasetCardComponent } from '@app/features/datasets/components/dataset-card.component';
import { DatasetFilterBarComponent } from '@app/features/datasets/components/dataset-filter-bar.component';
import { Dataset, DatasetService } from '@app/features/datasets';
import { PageStateComponent } from '@app/shared/ui/page-state/page-state.component';
import {
  ButtonComponent,
  DataTableColumn,
  DataTableComponent,
} from '@shared/ui';

type CatalogView = 'cards' | 'table';
type CatalogSort = 'title' | 'published' | 'topic';

@Component({
  standalone: true,
  selector: 'app-datasets-page',
  imports: [
    ButtonComponent,
    DatasetFilterBarComponent,
    DatasetCardComponent,
    DataTableComponent,
    PageStateComponent,
  ],
  templateUrl: './datasets-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetsPageComponent {
  protected readonly datasetService = inject(DatasetService);
  protected readonly accountService = inject(AccountService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    this.datasetService.ensureCatalogLoaded();
    this.datasetService.refreshCatalogIfStale();
  }

  protected readonly catalogErrorMessage = computed(() => {
    const state = this.datasetService.catalogLoadState();
    return state.status === 'error' ? state.message : null;
  });

  protected readonly view = signal<CatalogView>('cards');
  protected readonly sort = signal<CatalogSort>('title');
  protected readonly sortedDatasets = computed(() => {
    const rows = [...this.datasetService.filteredDatasets()];
    const sort = this.sort();
    rows.sort((left, right) => {
      if (sort === 'published') {
        return (right.updatedAt ?? '').localeCompare(left.updatedAt ?? '');
      }
      if (sort === 'topic') {
        return (
          left.topicName.localeCompare(right.topicName) ||
          left.title.localeCompare(right.title)
        );
      }
      return left.title.localeCompare(right.title);
    });
    return rows;
  });

  protected readonly hasActiveFilters = computed(() => {
    const f = this.datasetService.activeFilters();
    return [
      f.query,
      f.topicSlug,
      f.format,
      f.frequency,
      f.region,
      f.tag,
      f.license,
      f.publisher,
      f.year,
    ].some((value) => !!value);
  });

  protected readonly tableColumns: DataTableColumn<Dataset>[] = [
    { key: 'title', header: 'Title' },
    { key: 'topicName', header: 'Topic' },
    { key: 'region', header: 'Region' },
    { key: 'format', header: 'Format' },
    { key: 'frequency', header: 'Frequency' },
    {
      key: 'updatedAt',
      header: 'Published',
      align: 'right',
    },
  ];

  protected clearFilters(): void {
    this.datasetService.resetFilters();
  }

  protected retryCatalog(): void {
    this.datasetService.refreshCatalog();
  }

  protected onSortChange(event: Event): void {
    const value =
      event.target instanceof HTMLSelectElement ? event.target.value : '';
    if (value === 'title' || value === 'published' || value === 'topic') {
      this.sort.set(value);
    }
  }

  protected openDataset(dataset: Dataset): void {
    void this.router.navigate(['/datasets', dataset.id]);
  }

  protected toggleSaveDataset(dataset: Dataset): void {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], {
        queryParams: { returnUrl: '/datasets' },
      });
      return;
    }

    this.accountService.toggleSavedDataset(dataset);
  }
}
