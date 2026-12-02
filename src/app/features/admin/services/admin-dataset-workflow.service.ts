import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';
import { AdminDatasetJobService } from '@app/features/admin/services/admin-dataset-job.service';
import { AdminTaxonomyService } from '@app/features/admin/services/admin-taxonomy.service';
import {
  AdminDatasetDraft,
  AdminDatasetFile,
  AdminDatasetMetadata,
  AdminDatasetMetadataForm,
  AdminDatasetQueueParams,
  AdminDatasetQueueResponse,
  AdminDatasetQueueSummary,
  AdminDatasetRecord,
  AdminDatasetResources,
  AdminDatasetTagLink,
  AdminDatasetVersion,
  BackendAdminCategory,
  BackendAdminDataset,
  BackendAdminQueueResponse,
  BackendAdminRegion,
  BackendAdminTag,
  BackendAuditLog,
  BackendDatasetFile,
  BackendDatasetTagLink,
  BackendDatasetVersion,
  BackendStatusHistory,
  DatasetBulkAction,
  DatasetBulkActionJob,
  DatasetBulkActionJobDetail,
  DatasetBulkActionJobListPayload,
  DatasetBulkUploadJobListPayload,
  DatasetBulkUploadItemInput,
  DatasetBulkUploadJob,
  DatasetFrequencyValue,
} from '@app/features/admin/models/admin-dataset.model';
import {
  matchesDatasetId,
  resolveDatasetMetadata,
  resolveDatasetTitle,
} from '@app/features/admin/utils/dataset-metadata.util';
import {
  toAdminMetadata,
  toAdminRecord,
  toFile,
  toQueueParams,
  toQueueResponse,
  toTagLink,
  toVersion,
} from '@app/features/admin/services/admin-dataset-record.mapper';

@Injectable({ providedIn: 'root' })
export class AdminDatasetWorkflowService {
  private readonly api = inject(ApiService);
  private readonly taxonomy = inject(AdminTaxonomyService);
  private readonly jobs = inject(AdminDatasetJobService);

  listCategories(): Observable<BackendAdminCategory[]> {
    return this.taxonomy.listCategories();
  }

  listTags(): Observable<BackendAdminTag[]> {
    return this.taxonomy.listTags();
  }

  listRegions(): Observable<BackendAdminRegion[]> {
    return this.taxonomy.listRegions();
  }

  createRegion(name: string): Observable<BackendAdminRegion> {
    return this.taxonomy.createRegion(name);
  }

  updateRegion(id: string, name: string): Observable<BackendAdminRegion> {
    return this.taxonomy.updateRegion(id, name);
  }

  deleteRegion(id: string): Observable<void> {
    return this.taxonomy.deleteRegion(id);
  }

  listAdminQueue(
    params: AdminDatasetQueueParams,
  ): Observable<AdminDatasetQueueResponse> {
    return this.api
      .get<BackendAdminQueueResponse>(
        '/v1/dataset/admin-queue/',
        toQueueParams(params),
      )
      .pipe(map((response) => toQueueResponse(response)));
  }

  getAdminQueueSummary(): Observable<AdminDatasetQueueSummary> {
    return this.api.get<AdminDatasetQueueSummary>(
      '/v1/dataset/admin-queue/summary/',
    );
  }

  listOwnedQueue(): Observable<AdminDatasetRecord[]> {
    return this.api.get<BackendAdminDataset[]>('/v1/dataset/').pipe(
      switchMap((summaries) => {
        if (summaries.length === 0) {
          return of<AdminDatasetRecord[]>([]);
        }
        return forkJoin(
          summaries.map((item) =>
            this.api
              .get<BackendAdminDataset>(`/v1/dataset/${item.id}/`)
              .pipe(map((dataset) => toAdminRecord(dataset))),
          ),
        );
      }),
    );
  }

  getDataset(id: string): Observable<AdminDatasetRecord> {
    return this.api
      .get<BackendAdminDataset>(`/v1/dataset/${id}/`)
      .pipe(map((dataset) => toAdminRecord(dataset)));
  }

  updateDatasetCategory(
    datasetId: string,
    categoryId: string,
  ): Observable<AdminDatasetRecord> {
    return this.api
      .patch(`/v1/dataset/${datasetId}/`, { category: categoryId })
      .pipe(switchMap(() => this.getDataset(datasetId)));
  }

  getMetadata(id: string): Observable<AdminDatasetMetadata> {
    return this.api
      .get<BackendAdminDataset>(`/v1/dataset/${id}/`)
      .pipe(map((dataset) => toAdminMetadata(dataset)));
  }

  saveMetadata(
    datasetId: string,
    metadataId: string | null,
    form: AdminDatasetMetadataForm,
  ): Observable<AdminDatasetMetadata> {
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      license: form.license.trim(),
      frequency: form.frequency,
      region: form.region.trim(),
      year: form.year,
    };

    const resolvedId$ = metadataId
      ? of(metadataId)
      : this.getMetadata(datasetId).pipe(map((current) => current.metadataId));

    return resolvedId$.pipe(
      switchMap((id) =>
        id
          ? this.api.patch(`/v1/dataset/metadata/${id}/`, payload)
          : this.api.post('/v1/dataset/metadata/', {
              ...payload,
              dataset_id: datasetId,
            }),
      ),
      switchMap(() => this.getMetadata(datasetId)),
    );
  }

  linkTagById(datasetId: string, tagId: string): Observable<void> {
    return this.api
      .post('/v1/dataset/tag-links/', {
        dataset_id: datasetId,
        tag_id: tagId,
      })
      .pipe(map(() => undefined));
  }

  linkTagByName(
    datasetId: string,
    tagName: string,
    allowCreate = true,
  ): Observable<void> {
    return this.ensureTagLink(datasetId, tagName, allowCreate);
  }

  listTagLinks(datasetId: string): Observable<AdminDatasetTagLink[]> {
    return this.api
      .get<BackendDatasetTagLink[]>('/v1/dataset/tag-links/', {
        dataset: datasetId,
      })
      .pipe(
        map((tagLinks) =>
          tagLinks
            .filter((link) => matchesDatasetId(link.dataset, datasetId))
            .map((link) => toTagLink(link)),
        ),
      );
  }

  listResources(datasetId: string): Observable<AdminDatasetResources> {
    const params = { dataset: datasetId };
    return forkJoin({
      versions: this.api.get<BackendDatasetVersion[]>(
        '/v1/dataset/versions/',
        params,
      ),
      files: this.api.get<BackendDatasetFile[]>('/v1/dataset/files/', params),
      tagLinks: this.api.get<BackendDatasetTagLink[]>(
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

  deleteDataset(datasetId: string): Observable<void> {
    return this.api
      .delete(`/v1/dataset/${datasetId}/`)
      .pipe(map(() => undefined));
  }

  deleteFile(fileId: string): Observable<void> {
    return this.api
      .delete(`/v1/dataset/files/${fileId}/`)
      .pipe(map(() => undefined));
  }

  unlinkTag(linkId: string): Observable<void> {
    return this.api
      .delete(`/v1/dataset/tag-links/${linkId}/`)
      .pipe(map(() => undefined));
  }

  createCategory(name: string): Observable<BackendAdminCategory> {
    return this.taxonomy.createCategory(name);
  }

  updateCategory(id: string, name: string): Observable<BackendAdminCategory> {
    return this.taxonomy.updateCategory(id, name);
  }

  deleteCategory(id: string): Observable<void> {
    return this.taxonomy.deleteCategory(id);
  }

  createTag(name: string): Observable<BackendAdminTag> {
    return this.taxonomy.createTag(name);
  }

  updateTag(id: string, name: string): Observable<BackendAdminTag> {
    return this.taxonomy.updateTag(id, name);
  }

  deleteTag(id: string): Observable<void> {
    return this.taxonomy.deleteTag(id);
  }

  createDraftWithMetadata(
    draft: AdminDatasetDraft,
    allowTagCreate = true,
  ): Observable<string> {
    return this.api
      .post<BackendAdminDataset>('/v1/dataset/', {
        category: draft.categoryId,
      })
      .pipe(
        switchMap((dataset) =>
          this.api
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
                this.ensureTagLink(dataset.id, draft.tagName, allowTagCreate),
              ),
              map(() => dataset.id),
            ),
        ),
      );
  }

  uploadFile(
    datasetId: string,
    file: File,
    isPrimary = true,
  ): Observable<void> {
    const formData = new FormData();
    formData.append('dataset_id', datasetId);
    formData.append('file', file);
    formData.append('is_primary', String(isPrimary));
    return this.api
      .postMultipart<{ id: string }>('/v1/dataset/files/', formData)
      .pipe(map(() => undefined));
  }

  submitForReview(datasetId: string, reason?: string): Observable<void> {
    return this.api
      .post(`/v1/dataset/${datasetId}/submit-review/`, {
        reason: reason ?? 'Submitted for review.',
      })
      .pipe(map(() => undefined));
  }

  reviewDataset(
    datasetId: string,
    action: 'approve' | 'reject',
    reason?: string,
  ): Observable<void> {
    return this.api
      .post(`/v1/dataset/${datasetId}/review/`, {
        action,
        reason:
          reason ??
          (action === 'approve' ? 'Approved.' : 'Rejected — needs changes.'),
      })
      .pipe(map(() => undefined));
  }

  publishDataset(datasetId: string, reason?: string): Observable<void> {
    return this.api
      .post(`/v1/dataset/${datasetId}/publish/`, {
        reason: reason ?? 'Publishing approved dataset.',
      })
      .pipe(map(() => undefined));
  }

  unpublishDataset(datasetId: string, reason?: string): Observable<void> {
    return this.api
      .post(`/v1/dataset/${datasetId}/unpublish/`, {
        reason: reason ?? 'Temporarily withdrawing dataset.',
      })
      .pipe(map(() => undefined));
  }

  restoreDataset(datasetId: string, reason?: string): Observable<void> {
    return this.api
      .post(`/v1/dataset/${datasetId}/restore/`, {
        reason: reason ?? 'Restoring deleted dataset.',
      })
      .pipe(map(() => undefined));
  }

  transferOwner(
    datasetId: string,
    newOwnerId: string,
    reason?: string,
  ): Observable<void> {
    return this.api
      .post(`/v1/dataset/${datasetId}/transfer-owner/`, {
        new_owner_id: newOwnerId,
        reason: reason ?? 'Reassigning dataset ownership.',
      })
      .pipe(map(() => undefined));
  }

  validateFile(fileId: string, validationNotes?: string): Observable<void> {
    return this.api
      .post(`/v1/dataset/files/${fileId}/validate/`, {
        validation_notes: validationNotes ?? 'Admin revalidated file.',
      })
      .pipe(map(() => undefined));
  }

  createVersion(
    datasetId: string,
    versionNumber: string,
    changelog?: string,
  ): Observable<void> {
    return this.api
      .post('/v1/dataset/versions/', {
        dataset_id: datasetId,
        version_number: versionNumber.trim(),
        changelog: changelog?.trim() ?? '',
      })
      .pipe(map(() => undefined));
  }

  updateVersion(
    versionId: string,
    update: { versionNumber?: string; changelog?: string },
  ): Observable<void> {
    const payload: Record<string, string> = {};
    if (update.versionNumber !== undefined) {
      payload['version_number'] = update.versionNumber.trim();
    }
    if (update.changelog !== undefined) {
      payload['changelog'] = update.changelog.trim();
    }
    return this.api
      .patch(`/v1/dataset/versions/${versionId}/`, payload)
      .pipe(map(() => undefined));
  }

  deleteVersion(versionId: string): Observable<void> {
    return this.api
      .delete(`/v1/dataset/versions/${versionId}/`)
      .pipe(map(() => undefined));
  }

  setFilePrimary(fileId: string): Observable<void> {
    return this.api
      .patch(`/v1/dataset/files/${fileId}/`, { is_primary: true })
      .pipe(map(() => undefined));
  }

  runBulkAction(
    action: DatasetBulkAction,
    datasetIds: string[],
    reason?: string,
  ): Observable<DatasetBulkActionJob> {
    return this.jobs.runBulkAction(action, datasetIds, reason);
  }

  getBulkActionJob(jobId: string): Observable<DatasetBulkActionJobDetail> {
    return this.jobs.getBulkActionJob(jobId);
  }

  listBulkActionJobs(
    page = 1,
    pageSize = 10,
  ): Observable<DatasetBulkActionJobListPayload> {
    return this.jobs.listBulkActionJobs(page, pageSize);
  }

  runBulkUpload(
    items: DatasetBulkUploadItemInput[],
    options?: { publishAfterUpload?: boolean; reason?: string },
  ): Observable<DatasetBulkUploadJob> {
    return this.jobs.runBulkUpload(items, options);
  }

  getBulkUploadJob(jobId: string): Observable<DatasetBulkUploadJob> {
    return this.jobs.getBulkUploadJob(jobId);
  }

  listBulkUploadJobs(
    page = 1,
    pageSize = 10,
  ): Observable<DatasetBulkUploadJobListPayload> {
    return this.jobs.listBulkUploadJobs(page, pageSize);
  }

  listStatusHistory(datasetId: string): Observable<BackendStatusHistory[]> {
    return this.jobs.listStatusHistory(datasetId);
  }

  listAuditLogs(datasetId: string): Observable<BackendAuditLog[]> {
    return this.jobs.listAuditLogs(datasetId);
  }

  private ensureTagLink(
    datasetId: string,
    tagName: string,
    allowCreate: boolean,
  ): Observable<void> {
    const normalized = tagName.trim();
    if (!normalized) {
      return of(undefined);
    }

    return this.listTags().pipe(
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
          : this.api
              .post<BackendAdminTag>('/v1/dataset/tags/', {
                name: normalized,
              })
              .pipe(map((tag) => tag.id));

        return tagId$.pipe(
          switchMap((tagId) => this.linkTagById(datasetId, tagId)),
        );
      }),
    );
  }
}
