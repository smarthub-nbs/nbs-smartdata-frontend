import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { latestPopulatedMetadata } from '@app/shared/utils/latest-metadata.util';
import { isPublishedDataset } from '@app/features/datasets/utils/dataset-topic.util';
import { DatasetAdapter } from '@app/features/datasets/adapters/dataset-adapter.interface';
import {
  BackendCategory,
  BackendDataset,
  BackendDatasetFile,
  BackendDatasetMetadata,
  BackendDatasetVersion,
} from '@app/features/datasets/models/dataset-api.model';
import {
  Dataset,
  DatasetFilters,
  DatasetFrequency,
  DatasetFormat,
  DatasetTopic,
  DatasetVersionNote,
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
    const file = this.primaryFile(dataset);

    return {
      id: dataset.id,
      metadataId: metadata?.id ?? null,
      primaryFileId: file?.id ?? null,
      fileName: file?.filename?.trim() || undefined,
      fileSize: finiteFileSize(file?.file_size),
      status: this.resolveStatus(dataset.status),
      ownerId: dataset.publisher_user_id ?? null,
      year,
      title,
      description: metadata?.description?.trim() || '',
      topicSlug: topic?.slug ?? 'uncategorized',
      topicName: topic?.name ?? 'Uncategorized',
      format: this.resolveFormat(file),
      frequency: this.resolveFrequency(metadata?.frequency),
      region: metadata?.region?.trim() || '',
      keywords: this.resolveKeywords(dataset, topic?.slug),
      publisher: metadata?.publisher_name?.trim() || '',
      updatedAt: dataset.published_at?.trim() || null,
      recordCount: 0,
      license: metadata?.license?.trim() || '',
      unit: metadata?.unit?.trim() || '',
      revision: metadata?.revision?.trim() || '',
      versions: versionNotes(dataset.versions),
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

  private latestVersion(dataset: BackendDataset): BackendDatasetVersion | null {
    const versions = dataset.versions ?? [];
    let best: BackendDatasetVersion | null = null;
    let bestRank = Number.NEGATIVE_INFINITY;
    let foundRank = false;

    for (const version of versions) {
      const rank = finiteVersion(version.version_number);
      if (rank === null) {
        continue;
      }
      foundRank = true;
      if (rank >= bestRank) {
        best = version;
        bestRank = rank;
      }
    }

    if (foundRank) {
      return best;
    }
    return versions.at(-1) ?? null;
  }

  private primaryFile(dataset: BackendDataset): BackendDatasetFile | null {
    const files = this.latestVersion(dataset)?.files ?? [];
    if (files.length === 0) {
      return null;
    }
    return files.find((file) => file.is_primary) ?? files[0];
  }

  private resolveFormat(
    file: { file_format: string } | null,
  ): DatasetFormat | null {
    const fileFormat = file?.file_format.toUpperCase();
    if (!fileFormat || !isDatasetFormat(fileFormat)) {
      return null;
    }
    return fileFormat;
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

const DATASET_FORMATS = new Set<DatasetFormat>([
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
]);

function isDatasetFormat(value: string): value is DatasetFormat {
  return DATASET_FORMATS.has(value as DatasetFormat);
}

function versionNotes(
  versions: BackendDatasetVersion[] | undefined,
): DatasetVersionNote[] {
  return (versions ?? [])
    .map((version) => ({
      version: String(version.version_number).trim(),
      note: version.changelog?.trim() ?? '',
      rank: finiteVersion(version.version_number),
    }))
    .filter((version) => version.version && version.note)
    .sort((left, right) => {
      if (left.rank === null || right.rank === null) {
        return 0;
      }
      return left.rank - right.rank;
    })
    .map(({ version, note }) => ({ version, note }));
}

function finiteFileSize(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

function finiteVersion(
  value: number | string | null | undefined,
): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}
