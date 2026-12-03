import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '@app/core/auth/auth.service';
import { ToastService } from '@app/core/services/toast.service';
import {
  AdminDatasetDraft,
  AdminDatasetQueueResponse,
  AdminDatasetQueueSummary,
  AdminDatasetRecord,
} from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';
import { AdminWorkspaceActions } from '@app/features/admin/services/admin-workspace-actions';
import { AdminWorkspaceStore } from '@app/features/admin/services/admin-workspace.store';
import { AdminBulkJobService } from '@app/features/admin/services/admin-bulk-job.service';
import { AdminQueueStore } from '@app/features/admin/services/admin-queue.store';
import { DatasetService } from '@app/features/datasets';
import { of, throwError } from 'rxjs';

const draftRecord: AdminDatasetRecord = {
  id: 'ds-draft',
  slug: 'climate-draft',
  status: 'draft',
  visibility: false,
  categorySlug: 'climate',
  categoryName: 'Climate',
  title: 'Climate Draft',
  hasMetadata: true,
  hasFile: true,
  hasTag: true,
  primaryFileId: 'file-1',
};

const reviewRecord: AdminDatasetRecord = {
  ...draftRecord,
  id: 'ds-review',
  slug: 'climate-review',
  status: 'in_review',
  title: 'Climate Review',
};

const queueResponse: AdminDatasetQueueResponse = {
  items: [draftRecord, reviewRecord],
  pagination: {
    page: 1,
    pageSize: 10,
    totalPages: 1,
    totalItems: 2,
    hasNext: false,
    hasPrevious: false,
    next: null,
    previous: null,
  },
};

const queueSummary: AdminDatasetQueueSummary = {
  total: 2,
  draft: 1,
  in_review: 1,
  approved: 0,
  rejected: 0,
  published: 0,
};

describe('AdminWorkspaceStore', () => {
  let store: AdminWorkspaceStore;
  let workflow: jasmine.SpyObj<AdminDatasetWorkflowService>;
  let datasetService: jasmine.SpyObj<DatasetService>;
  let toast: jasmine.SpyObj<ToastService>;
  let auth: {
    canSeeAllDatasets: jasmine.Spy;
    canReviewDatasets: jasmine.Spy;
  };

  beforeEach(() => {
    workflow = jasmine.createSpyObj('AdminDatasetWorkflowService', [
      'listAdminQueue',
      'getAdminQueueSummary',
      'listOwnedQueue',
      'getDataset',
      'submitForReview',
      'reviewDataset',
      'publishDataset',
      'createDraftWithMetadata',
      'uploadFile',
      'deleteDataset',
    ]);
    datasetService = jasmine.createSpyObj('DatasetService', [
      'markCatalogStale',
    ]);
    toast = jasmine.createSpyObj('ToastService', ['success', 'error', 'show']);
    auth = {
      canSeeAllDatasets: jasmine
        .createSpy('canSeeAllDatasets')
        .and.returnValue(true),
      canReviewDatasets: jasmine
        .createSpy('canReviewDatasets')
        .and.returnValue(false),
    };

    workflow.listAdminQueue.and.returnValue(of(queueResponse));
    workflow.getAdminQueueSummary.and.returnValue(of(queueSummary));
    workflow.listOwnedQueue.and.returnValue(of([draftRecord, reviewRecord]));
    workflow.getDataset.and.callFake((id: string) =>
      of(id === reviewRecord.id ? reviewRecord : draftRecord),
    );
    workflow.submitForReview.and.returnValue(of(undefined));
    workflow.reviewDataset.and.returnValue(of(undefined));
    workflow.publishDataset.and.returnValue(of(undefined));

    TestBed.configureTestingModule({
      providers: [
        AdminWorkspaceStore,
        AdminWorkspaceActions,
        AdminBulkJobService,
        AdminQueueStore,
        provideRouter([]),
        { provide: AdminDatasetWorkflowService, useValue: workflow },
        { provide: DatasetService, useValue: datasetService },
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
      ],
    });

    store = TestBed.inject(AdminWorkspaceStore);
  });

  it('loads the reviewer queue and summary on init', () => {
    store.init({ datasetId: 'ds-draft' });

    expect(workflow.getAdminQueueSummary).toHaveBeenCalled();
    expect(workflow.listAdminQueue).toHaveBeenCalled();
    expect(store.items().length).toBe(2);
    expect(store.selectedRecord()?.id).toBe('ds-draft');
    expect(store.summary()).toEqual(queueSummary);
  });

  it('reloads the queue when the status filter changes', () => {
    store.init();
    workflow.listAdminQueue.calls.reset();

    store.setStatusFilter('draft');

    expect(workflow.listAdminQueue).toHaveBeenCalledWith(
      jasmine.objectContaining({ status: 'draft', page: 1 }),
    );
  });

  it('submits a dataset and shows a success message', () => {
    store.init({ datasetId: 'ds-draft' });
    workflow.listAdminQueue.calls.reset();

    store.submit('ds-draft');

    expect(workflow.submitForReview).toHaveBeenCalledWith('ds-draft');
    expect(toast.success).toHaveBeenCalledWith(
      'Submitted for review. An admin will approve or reject it.',
    );
    expect(workflow.listAdminQueue).toHaveBeenCalled();
    expect(datasetService.markCatalogStale).toHaveBeenCalled();
  });

  it('approves and publishes datasets through workflow actions', () => {
    store.init({ datasetId: 'ds-review' });

    store.approve('ds-review', 'final');
    expect(workflow.reviewDataset).toHaveBeenCalledWith(
      'ds-review',
      'approve',
      undefined,
      'final',
    );
    expect(toast.success).toHaveBeenCalledWith(
      'Dataset approved. You can now publish it.',
    );

    store.publish('ds-review');
    expect(workflow.publishDataset).toHaveBeenCalledWith('ds-review');
    expect(toast.show).toHaveBeenCalledWith(
      jasmine.objectContaining({
        message: 'Dataset published. It is now visible in the catalogue.',
        variant: 'success',
      }),
    );
    expect(store.publishedId()).toBe('ds-review');
  });

  it('surfaces workflow errors', () => {
    workflow.submitForReview.and.returnValue(
      throwError(() => new Error('Submit failed')),
    );
    store.init({ datasetId: 'ds-draft' });

    store.submit('ds-draft');

    expect(toast.error).toHaveBeenCalledWith('Submit failed');
  });

  it('filters and paginates owned datasets for publishers', () => {
    TestBed.resetTestingModule();
    auth.canSeeAllDatasets.and.returnValue(false);

    TestBed.configureTestingModule({
      providers: [
        AdminWorkspaceStore,
        AdminWorkspaceActions,
        AdminBulkJobService,
        AdminQueueStore,
        provideRouter([]),
        { provide: AdminDatasetWorkflowService, useValue: workflow },
        { provide: DatasetService, useValue: datasetService },
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
      ],
    });

    const publisherStore = TestBed.inject(AdminWorkspaceStore);
    publisherStore.init();

    expect(workflow.listOwnedQueue).toHaveBeenCalled();
    expect(workflow.listAdminQueue).not.toHaveBeenCalled();
    expect(workflow.getAdminQueueSummary).not.toHaveBeenCalled();
    expect(publisherStore.scope).toBe('own');
    expect(publisherStore.items().length).toBe(2);

    publisherStore.setStatusFilter('in_review');

    expect(publisherStore.items().length).toBe(1);
    expect(publisherStore.items()[0].status).toBe('in_review');
    expect(publisherStore.summary().in_review).toBe(1);
  });

  it('creates a draft, uploads the file, and submits it for review', () => {
    const draft: AdminDatasetDraft = {
      categoryId: 'cat-1',
      title: 'Climate Draft',
      description: 'Draft description',
      license: 'Open',
      frequency: 'annual',
      region: 'National',
      year: 2022,
      tagName: 'climate',
    };
    const file = new File(['rows'], 'climate.csv', { type: 'text/csv' });
    workflow.createDraftWithMetadata.and.returnValue(of('ds-new'));
    workflow.uploadFile.and.returnValue(of(undefined));
    store.init();

    let createdId = '';
    store.createDraft(draft, file).subscribe((id) => {
      createdId = id;
    });

    expect(createdId).toBe('ds-new');
    expect(workflow.createDraftWithMetadata).toHaveBeenCalledWith(draft, false);
    expect(workflow.uploadFile).toHaveBeenCalledWith('ds-new', file);
    expect(toast.success).toHaveBeenCalledWith(
      'Draft created and file uploaded. Complete any remaining requirements, then submit for review.',
    );

    store.submit('ds-new');
    expect(workflow.submitForReview).toHaveBeenCalledWith('ds-new');
  });

  it('leaves the created draft in place when the file upload fails', () => {
    const draft: AdminDatasetDraft = {
      categoryId: 'cat-1',
      title: 'Climate Draft',
      description: 'Draft description',
      license: 'Open',
      frequency: 'annual',
      region: 'National',
      year: 2022,
      tagName: 'climate',
    };
    const file = new File(['rows'], 'climate.csv', { type: 'text/csv' });
    workflow.createDraftWithMetadata.and.returnValue(of('ds-new'));
    workflow.uploadFile.and.returnValue(
      throwError(() => new Error('Upload failed')),
    );
    store.init();

    store.createDraft(draft, file).subscribe({
      error: () => undefined,
    });

    expect(workflow.createDraftWithMetadata).toHaveBeenCalled();
    expect(workflow.deleteDataset).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Upload failed');
    expect(store.actionLoading()).toBe('');
  });
});
