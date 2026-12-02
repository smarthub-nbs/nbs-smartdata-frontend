import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { latestPopulatedMetadata } from '@app/shared/utils/latest-metadata.util';
import { isPublishedDataset } from '@app/features/datasets/utils/dataset-topic.util';
import { DatasetAdapter } from '@app/features/datasets/adapters/dataset-adapter.interface';
import {
  BackendCategory,
  BackendDataset,
  BackendDatasetMetadata,
} from '@app/features/datasets/models/dataset-api.model';
import {
  Dataset,
  DatasetFilters,
  DatasetFrequency,
  DatasetFormat,
  DatasetTopic,
  DatasetWorkflowStatus,
} from '@app/features/datasets/models/dataset.model';

@Injectable()
export class HttpDatasetAdapter implements DatasetAdapter {
  private readonly api = inject(ApiService);

  list(filters?: DatasetFilters): Observable<Dataset[]> {
    const params = this.toListParams(filters);

    return this.api
      .get<BackendDataset[]>('/v1/dataset/', params)
      .pipe(
        map((items) =>
          items
            .filter(isPublishedDataset)
            .map((dataset) => this.toDataset(dataset)),
        ),
      );
  }

  getById(id: string): Observable<Dataset> {
    return this.api
      .get<BackendDataset>(`/v1/dataset/${id}/`)
      .pipe(map((dataset) => this.toDataset(dataset)));
  }

  listTopics(): Observable<DatasetTopic[]> {
    return this.api.get<BackendCategory[]>('/v1/dataset/categories/').pipe(
      map((categories) =>
        categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: category.name,
          description: `${category.name} datasets`,
          datasetCount: 0,
        })),
      ),
    );
  }

  private toListParams(filters?: DatasetFilters): Record<string, string> {
    const params: Record<string, string> = { status: 'published' };
    if (!filters) {
      return params;
    }
    const query = filters.query.trim();
    if (query) {
      params['q'] = query;
    }
    if (filters.topicSlug) {
      params['category'] = filters.topicSlug;
    }
    if (filters.region) {
      params['region'] = filters.region;
    }
    if (filters.frequency) {
      params['frequency'] = filters.frequency.toLowerCase();
    }
    if (filters.format) {
      params['file_format'] = filters.format.toLowerCase();
    }
    if (filters.tag) {
      params['tag'] = filters.tag;
    }
    if (filters.license) {
      params['license'] = filters.license;
    }
    if (filters.publisher) {
      params['publisher'] = filters.publisher;
    }
    if (filters.year) {
      params['year'] = filters.year;
    }

    return params;
  }

  private toDataset(dataset: BackendDataset): Dataset {
    const metadata = latestPopulatedMetadata(dataset.metadata);
    const topic = dataset.category;
    const title = this.resolveDisplayTitle(metadata, dataset.slug);
    const year = metadata?.year ?? null;

    return {
      id: dataset.id,
      metadataId: metadata?.id ?? null,
      primaryFileId: this.resolvePrimaryFileId(dataset),
      status: this.resolveStatus(dataset.status),
      ownerId: dataset.publisher_user_id ?? null,
      year,
      title,
      description: metadata?.description?.trim() || '',
      topicSlug: topic?.slug ?? 'uncategorized',
      topicName: topic?.name ?? 'Uncategorized',
      format: this.resolveFormat(dataset),
      frequency: this.resolveFrequency(metadata?.frequency),
      region: metadata?.region?.trim() || '',
      keywords: this.resolveKeywords(dataset, topic?.slug),
      publisher: metadata?.publisher_name?.trim() || '',
      updatedAt: dataset.published_at?.trim() || null,
      recordCount: 0,
      license: metadata?.license?.trim() || '',
      unit: metadata?.unit?.trim() || '',
      revision: metadata?.revision?.trim() || '',
    };
  }

  private resolveDisplayTitle(
    metadata: BackendDatasetMetadata | undefined,
    slug: string,
  ): string {
    const title = metadata?.title?.trim();
    if (title) {
      return title;
    }

    const fromSlug = slug
      .split(/[-_]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');

    return fromSlug || 'Untitled dataset';
  }

  private resolveStatus(status?: string): DatasetWorkflowStatus | undefined {
    if (
      status === 'draft' ||
      status === 'in_review' ||
      status === 'approved' ||
      status === 'rejected' ||
      status === 'published'
    ) {
      return status;
    }
    return undefined;
  }

  private resolveKeywords(
    dataset: BackendDataset,
    topicSlug?: string,
  ): string[] {
    const tagNames = dataset.tags?.map((tag) => tag.name) ?? [];
    if (tagNames.length > 0) {
      return tagNames;
    }
    return [dataset.slug, topicSlug].filter((value): value is string =>
      Boolean(value),
    );
  }

  private resolvePrimaryFileId(dataset: BackendDataset): string | null {
    const latestVersion = [...(dataset.versions ?? [])].sort(
      (a, b) => Number(b.version_number) - Number(a.version_number),
    )[0];
    if (!latestVersion?.files?.length) {
      return null;
    }

    const primary =
      latestVersion.files.find((file) => file.is_primary) ??
      latestVersion.files[0];
    return primary?.id ?? null;
  }

  private resolveFormat(dataset: BackendDataset): DatasetFormat | null {
    const fileFormat = dataset.versions
      ?.flatMap((version) => version.files ?? [])
      .map((file) => file.file_format.toUpperCase())
      .find((format) =>
        [
          'CSV',
          'TSV',
          'TXT',
          'XLS',
          'XLSX',
          'JSON',
          'XML',
          'SDMX',
          'PDF',
          'ZIP',
        ].includes(format),
      ) as DatasetFormat | undefined;

    return fileFormat ?? null;
  }

  private resolveFrequency(
    frequency: string | undefined,
  ): DatasetFrequency | null {
    switch (frequency?.trim().toLowerCase()) {
      case 'annual':
      case 'yearly':
        return 'Annual';
      case 'quarterly':
        return 'Quarterly';
      case 'monthly':
        return 'Monthly';
      default:
        return null;
    }
  }
}
