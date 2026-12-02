import {
  AdminDatasetFile,
  AdminDatasetMetadata,
  AdminDatasetQueueParams,
  AdminDatasetQueueResponse,
  AdminDatasetRecord,
  AdminDatasetTagLink,
  AdminDatasetVersion,
  BackendAdminDataset,
  BackendAdminQueueResponse,
  BackendDatasetFile,
  BackendDatasetTagLink,
  BackendDatasetVersion,
  DatasetFrequencyValue,
} from '@app/features/admin/models/admin-dataset.model';
import {
  resolveDatasetMetadata,
  resolveDatasetTitle,
} from '@app/features/admin/utils/dataset-metadata.util';

export function toQueueParams(
  params: AdminDatasetQueueParams,
): Record<string, string> {
  const query: Record<string, string> = {};
  const search = params.q?.trim();

  if (search) {
    query['q'] = search;
  }
  if (params.status) {
    query['status'] = params.status;
  }
  if (params.page) {
    query['page'] = String(params.page);
  }
  if (params.pageSize) {
    query['page_size'] = String(params.pageSize);
  }

  return query;
}

export function toQueueResponse(
  response: BackendAdminQueueResponse,
): AdminDatasetQueueResponse {
  return {
    items: response.items.map((item) => ({
      id: item.id,
      slug: item.slug,
      status: item.status,
      visibility: item.visibility,
      categorySlug: item.category_slug,
      categoryName: item.category_name,
      title: item.title ?? item.slug,
      hasMetadata: item.has_metadata,
      hasFile: item.has_file,
      hasTag: item.has_tag,
      primaryFileId: item.primary_file_id,
    })),
    pagination: {
      page: response.pagination.page,
      pageSize: response.pagination.page_size,
      totalPages: response.pagination.total_pages,
      totalItems: response.pagination.total_items,
      hasNext: response.pagination.has_next,
      hasPrevious: response.pagination.has_previous,
      next: response.pagination.next,
      previous: response.pagination.previous,
    },
  };
}

export function toAdminRecord(
  dataset: BackendAdminDataset,
): AdminDatasetRecord {
  const files =
    dataset.versions?.flatMap((version) => version.files ?? []) ?? [];
  const primary = files.find((file) => file.is_primary) ?? files[0] ?? null;

  return {
    id: dataset.id,
    slug: dataset.slug,
    status: dataset.status,
    visibility: dataset.visibility,
    categorySlug: dataset.category?.slug ?? null,
    categoryName: dataset.category?.name ?? null,
    title: resolveDatasetTitle(dataset.metadata, dataset.slug),
    hasMetadata: (dataset.metadata?.length ?? 0) > 0,
    hasFile: files.length > 0,
    hasTag: (dataset.tags?.length ?? 0) > 0,
    primaryFileId: primary?.id ?? null,
  };
}

export function toAdminMetadata(
  dataset: BackendAdminDataset,
): AdminDatasetMetadata {
  const metadata = resolveDatasetMetadata(dataset.metadata);
  return {
    metadataId: metadata?.id ?? null,
    title: metadata?.title ?? '',
    description: metadata?.description ?? '',
    license: metadata?.license?.trim() || '',
    frequency: toFrequencyValue(metadata?.frequency),
    region: metadata?.region ?? 'National',
    year: metadata?.year ?? null,
    unit: metadata?.unit?.trim() || '',
    publisher: metadata?.publisher_name?.trim() || '',
  };
}

export function toVersion(version: BackendDatasetVersion): AdminDatasetVersion {
  return {
    id: version.id,
    versionNumber: version.version_number,
    changelog: version.changelog,
  };
}

export function toFile(file: BackendDatasetFile): AdminDatasetFile {
  return {
    id: file.id,
    filename: file.filename,
    fileFormat: file.file_format,
    fileSize: file.file_size,
    isPrimary: file.is_primary,
    validationStatus: file.validation_status,
  };
}

export function toTagLink(link: BackendDatasetTagLink): AdminDatasetTagLink {
  return {
    linkId: link.id,
    tagId: link.tag.id,
    tagName: link.tag.name,
    tagSlug: link.tag.slug,
  };
}

export function toFrequencyValue(
  frequency: string | undefined,
): DatasetFrequencyValue {
  switch ((frequency ?? '').toLowerCase()) {
    case 'quarterly':
      return 'quarterly';
    case 'monthly':
      return 'monthly';
    default:
      return 'annual';
  }
}
