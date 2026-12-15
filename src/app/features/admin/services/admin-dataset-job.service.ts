import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import {
  BackendAuditLog,
  BackendStatusHistory,
  DatasetBulkAction,
  DatasetBulkActionJob,
  DatasetBulkActionJobDetail,
  DatasetBulkActionJobListPayload,
  DatasetBulkUploadItemInput,
  DatasetBulkUploadJob,
  DatasetBulkUploadJobListPayload,
} from '@app/features/admin/models/admin-dataset.model';
import { matchesDatasetId } from '@app/features/admin/utils/dataset-metadata.util';

@Injectable({ providedIn: 'root' })
export class AdminDatasetJobService {
  private readonly api = inject(ApiService);

  runBulkAction(
    action: DatasetBulkAction,
    datasetIds: string[],
    reason?: string,
  ): Observable<DatasetBulkActionJob> {
    return this.api.post<DatasetBulkActionJob>(
      '/v1/dataset/admin-queue/bulk-action/',
      {
        action,
        dataset_ids: datasetIds,
        reason: reason ?? '',
      },
    );
  }

  getBulkActionJob(jobId: string): Observable<DatasetBulkActionJobDetail> {
    return this.api.get<DatasetBulkActionJobDetail>(
      `/v1/dataset/admin-queue/bulk-action/jobs/${jobId}/`,
    );
  }

  listBulkActionJobs(
    page = 1,
    pageSize = 10,
  ): Observable<DatasetBulkActionJobListPayload> {
    return this.api.get<DatasetBulkActionJobListPayload>(
      '/v1/dataset/admin-queue/bulk-action/jobs/',
      {
        page: String(page),
        page_size: String(pageSize),
      },
    );
  }

  runBulkUpload(
    items: DatasetBulkUploadItemInput[],
    options?: { publishAfterUpload?: boolean; reason?: string },
  ): Observable<DatasetBulkUploadJob> {
    const formData = new FormData();
    formData.append(
      'items',
      JSON.stringify(
        items.map((item) => ({
          dataset_id: item.datasetId,
          ...(item.datasetVersionId
            ? { dataset_version_id: item.datasetVersionId }
            : {}),
          is_primary: item.isPrimary ?? true,
        })),
      ),
    );
    for (const item of items) {
      formData.append('files', item.file, item.file.name);
    }
    formData.append(
      'publish_after_upload',
      String(options?.publishAfterUpload ?? false),
    );
    if (options?.reason) {
      formData.append('reason', options.reason);
    }
    return this.api.postMultipart<DatasetBulkUploadJob>(
      '/v1/dataset/admin-queue/bulk-upload/',
      formData,
    );
  }

  getBulkUploadJob(jobId: string): Observable<DatasetBulkUploadJob> {
    return this.api.get<DatasetBulkUploadJob>(
      `/v1/dataset/admin-queue/bulk-upload/jobs/${jobId}/`,
    );
  }

  listBulkUploadJobs(
    page = 1,
    pageSize = 10,
  ): Observable<DatasetBulkUploadJobListPayload> {
    return this.api.get<DatasetBulkUploadJobListPayload>(
      '/v1/dataset/admin-queue/bulk-upload/jobs/',
      {
        page: String(page),
        page_size: String(pageSize),
      },
    );
  }

  listStatusHistory(datasetId: string): Observable<BackendStatusHistory[]> {
    return this.api.get<BackendStatusHistory[]>('/v1/dataset/status-history/', {
      dataset: datasetId,
    });
  }

  listAuditLogs(datasetId: string): Observable<BackendAuditLog[]> {
    return this.api
      .get<BackendAuditLog[]>('/v1/dataset/audit-logs/', {
        dataset: datasetId,
      })
      .pipe(
        map((logs) =>
          logs.filter((log) => matchesDatasetId(log.dataset, datasetId)),
        ),
      );
  }
}
