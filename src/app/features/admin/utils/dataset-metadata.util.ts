import { BackendAdminDatasetMetadata } from '@app/features/admin/models/admin-dataset.model';
import { latestPopulatedMetadata } from '@app/shared/utils/latest-metadata.util';

export function resolveDatasetMetadata(
  records: BackendAdminDatasetMetadata[] | undefined,
): BackendAdminDatasetMetadata | undefined {
  return latestPopulatedMetadata(records);
}

export function resolveDatasetTitle(
  records: BackendAdminDatasetMetadata[] | undefined,
  slug: string,
): string {
  const title = resolveDatasetMetadata(records)?.title?.trim();
  return title || slug;
}

export function matchesDatasetId(
  dataset: string | { id: string } | null | undefined,
  datasetId: string,
): boolean {
  if (!dataset) {
    return false;
  }
  return typeof dataset === 'string'
    ? dataset === datasetId
    : dataset.id === datasetId;
}
