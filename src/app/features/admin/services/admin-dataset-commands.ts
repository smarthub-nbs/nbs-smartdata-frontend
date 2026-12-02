import { Observable, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';
import {
  AdminDatasetDraft,
  AdminDatasetResources,
  BackendAdminTag,
  BackendAdminDataset,
  BackendDatasetFile,
  BackendDatasetTagLink,
  BackendDatasetVersion,
} from '@app/features/admin/models/admin-dataset.model';
import { matchesDatasetId } from '@app/features/admin/utils/dataset-metadata.util';
import {
  toFile,
  toTagLink,
  toVersion,
} from '@app/features/admin/services/admin-dataset-record.mapper';

export function listDatasetResources(
  api: ApiService,
  datasetId: string,
): Observable<AdminDatasetResources> {
  const params = { dataset: datasetId };
  return forkJoin({
    versions: api.get<BackendDatasetVersion[]>('/v1/dataset/versions/', params),
    files: api.get<BackendDatasetFile[]>('/v1/dataset/files/', params),
    tagLinks: api.get<BackendDatasetTagLink[]>(
      '/v1/dataset/tag-links/',
      params,
    ),
  }).pipe(
    map(({ versions, files, tagLinks }) => ({
      versions: versions
        .filter((version) => matchesDatasetId(version.dataset, datasetId))
        .map((version) => toVersion(version)),
      files: files
        .filter((file) =>
          matchesDatasetId(file.dataset_version?.dataset, datasetId),
        )
        .map((file) => toFile(file)),
      tagLinks: tagLinks
        .filter((link) => matchesDatasetId(link.dataset, datasetId))
        .map((link) => toTagLink(link)),
    })),
  );
}

export function createDraftWithMetadata(
  api: ApiService,
  draft: AdminDatasetDraft,
  allowTagCreate: boolean,
  ensureTagLink: (
    datasetId: string,
    tagName: string,
    allowCreate: boolean,
  ) => Observable<void>,
): Observable<string> {
  return api
    .post<BackendAdminDataset>('/v1/dataset/', {
      category: draft.categoryId,
    })
    .pipe(
      switchMap((dataset) =>
        api
          .post('/v1/dataset/metadata/', {
            dataset_id: dataset.id,
            title: draft.title.trim(),
            description: draft.description.trim(),
            license: draft.license.trim(),
            frequency: draft.frequency,
            region: draft.region.trim(),
            year: draft.year,
          })
          .pipe(
            switchMap(() =>
              ensureTagLink(dataset.id, draft.tagName, allowTagCreate),
            ),
            map(() => dataset.id),
          ),
      ),
    );
}

export function ensureDatasetTagLink(
  datasetId: string,
  tagName: string,
  allowCreate: boolean,
  listTags: () => Observable<BackendAdminTag[]>,
  createTag: (name: string) => Observable<BackendAdminTag>,
  linkTagById: (datasetId: string, tagId: string) => Observable<void>,
): Observable<void> {
  const normalized = tagName.trim();
  if (!normalized) {
    return of(undefined);
  }

  return listTags().pipe(
    switchMap((tags) => {
      const slug = normalized
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const existing = tags.find(
        (tag) =>
          tag.slug === slug ||
          tag.name.toLowerCase() === normalized.toLowerCase(),
      );

      if (!existing && !allowCreate) {
        return throwError(
          () =>
            new ApiError(
              'Choose an existing tag from the list. Only admins can create new tags.',
              400,
            ),
        );
      }

      const tagId$ = existing
        ? of(existing.id)
        : createTag(normalized).pipe(map((tag) => tag.id));

      return tagId$.pipe(
        switchMap((tagId) => linkTagById(datasetId, tagId)),
      );
    }),
  );
}
