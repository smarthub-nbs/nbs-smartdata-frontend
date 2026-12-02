import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Dataset,
  DatasetFilters,
  DatasetTopic,
} from '@app/features/datasets/models/dataset.model';
import { DatasetCatalogStore } from '@app/features/datasets/services/dataset-catalog.store';
import { DatasetDetailCacheStore } from '@app/features/datasets/services/dataset-detail-cache.store';

@Injectable({ providedIn: 'root' })
export class DatasetService {
  private readonly catalog = inject(DatasetCatalogStore);
  private readonly detail = inject(DatasetDetailCacheStore);

  readonly topics = this.catalog.topics;
  readonly tags = this.catalog.tags;
  readonly activeFilters = this.catalog.activeFilters;
  readonly catalogLoadState = this.catalog.catalogLoadState;
  readonly detailLoadState = this.detail.detailLoadState;
  readonly filteredDatasets = this.catalog.filteredDatasets;
  readonly regions = this.catalog.regions;
  readonly formats = this.catalog.formats;
  readonly frequencies = this.catalog.frequencies;
  readonly licenses = this.catalog.licenses;
  readonly publishers = this.catalog.publishers;
  readonly years = this.catalog.years;

  ensureCatalogLoaded(): void {
    this.catalog.ensureCatalogLoaded();
  }

  setFilters(partial: Partial<DatasetFilters>): void {
    this.catalog.setFilters(partial);
  }

  resetFilters(): void {
    this.catalog.resetFilters();
  }

  listDatasets(): Dataset[] {
    return this.catalog.listDatasets();
  }

  getSnapshot(limit?: number): Dataset[] {
    return this.catalog.getSnapshot(limit);
  }

  listByIds(ids: string[]): Dataset[] {
    return this.catalog.listByIds(ids);
  }

  getById(id: string): Dataset | undefined {
    return this.catalog.getById(id);
  }

  visibleDataset(id: string): Dataset | undefined {
    return this.detail.visibleDataset(id);
  }

  loadDatasetById(id: string): Observable<Dataset> {
    return this.detail.loadDatasetById(id);
  }

  getTopic(slug: string): DatasetTopic | undefined {
    return this.catalog.getTopic(slug);
  }

  getTopics(): DatasetTopic[] {
    return this.catalog.getTopics();
  }

  getByTopic(slug: string): Dataset[] {
    return this.catalog.getByTopic(slug);
  }

  search(query: string): Dataset[] {
    return this.catalog.search(query);
  }

  markCatalogStale(): void {
    this.catalog.markCatalogStale();
  }

  refreshCatalogIfStale(): void {
    this.catalog.refreshCatalogIfStale();
  }

  refreshCatalog(): void {
    this.catalog.refreshCatalog();
  }

  patchLocalDataset(id: string, patch: Partial<Dataset>): void {
    this.detail.patchLocalDataset(id, patch);
  }

  patchRecordCountFromPreview(id: string, totalRows: number | null): void {
    this.detail.patchRecordCountFromPreview(id, totalRows);
  }

  searchCatalog(query: string): Observable<Dataset[]> {
    return this.catalog.searchCatalog(query);
  }
}
