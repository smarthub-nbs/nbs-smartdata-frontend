import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { AuthService } from '@app/core/auth/auth.service';
import {
  ADMIN_QUEUE_PAGE_SIZE,
  AdminDatasetQueueResponse,
  AdminDatasetRecord,
} from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';
import { AdminQueueStore } from '@app/features/admin/services/admin-queue.store';

const draft: AdminDatasetRecord = {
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

const review: AdminDatasetRecord = {
  ...draft,
  id: 'ds-review',
  slug: 'climate-review',
  status: 'in_review',
  title: 'Climate Review',
};

const queue: AdminDatasetQueueResponse = {
  items: [draft, review],
  pagination: {
    page: 1,
    pageSize: ADMIN_QUEUE_PAGE_SIZE,
    totalPages: 1,
    totalItems: 2,
    hasNext: false,
    hasPrevious: false,
    next: null,
    previous: null,
  },
};

describe('AdminQueueStore', () => {
  let store: AdminQueueStore;
  let workflow: jasmine.SpyObj<AdminDatasetWorkflowService>;

  beforeEach(() => {
    workflow = jasmine.createSpyObj('AdminDatasetWorkflowService', [
      'listAdminQueue',
      'getAdminQueueSummary',
      'listOwnedQueue',
      'getDataset',
    ]);
    workflow.listAdminQueue.and.returnValue(of(queue));
    workflow.getAdminQueueSummary.and.returnValue(
      of({
        total: 2,
        draft: 1,
        in_review: 1,
        approved: 0,
        rejected: 0,
        published: 0,
      }),
    );

    TestBed.configureTestingModule({
      providers: [
        AdminQueueStore,
        { provide: AdminDatasetWorkflowService, useValue: workflow },
        {
          provide: AuthService,
          useValue: { canSeeAllDatasets: () => true },
        },
      ],
    });
    store = TestBed.inject(AdminQueueStore);
  });

  it('loads the reviewer queue and checks every row on the page', () => {
    store.load();

    expect(store.items().map((item) => item.id)).toEqual([
      'ds-draft',
      'ds-review',
    ]);
    expect(store.pageRangeLabel()).toBe('1–2 of 2');
    expect(store.allPageChecked()).toBeFalse();

    store.toggleCheckAllOnPage();
    expect(store.checkedDatasetIds()).toEqual(['ds-draft', 'ds-review']);
    expect(store.allPageChecked()).toBeTrue();

    store.toggleChecked('ds-draft');
    expect(store.checkedCount()).toBe(1);
  });

  it('asks the server for the selected status', () => {
    store.setStatusFilter('draft');

    expect(workflow.listAdminQueue).toHaveBeenCalledWith(
      jasmine.objectContaining({ status: 'draft', page: 1 }),
    );
  });

  it('keeps the previous rows and records the error when the queue fails', () => {
    workflow.listAdminQueue.and.returnValue(
      throwError(() => new ApiError('Queue unavailable', 500)),
    );

    store.load();

    expect(store.queueError()).toBe('Queue unavailable');
    expect(store.queueLoading()).toBeFalse();
    expect(store.items()).toEqual([]);
  });
});
