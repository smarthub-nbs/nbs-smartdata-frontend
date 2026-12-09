import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ToastService } from '@app/core/services/toast.service';
import {
  ManagedUser,
  UserListPagination,
} from '@app/features/users/models/user-management.model';
import { UserManagementService } from '@app/features/users/services/user-management.service';
import { UsersDirectoryStore } from '@app/features/users/services/users-directory.store';

const reviewer: ManagedUser = {
  id: 'user-1',
  email: 'reviewer@nbs.go.tz',
  firstName: 'Asha',
  lastName: 'Mushi',
  displayName: 'Asha Mushi',
  isActive: true,
  isVerified: true,
  isStaff: false,
  isSuperuser: false,
  accountOrigin: 'staff',
  groups: ['reviewer'],
  createdAt: '2026-01-01',
  lastLogin: null,
  lastLoginAt: null,
};

const pagination: UserListPagination = {
  page: 1,
  pageSize: 10,
  totalPages: 2,
  totalItems: 12,
  hasNext: true,
  hasPrevious: false,
  next: null,
  previous: null,
};

describe('UsersDirectoryStore', () => {
  let store: UsersDirectoryStore;
  let usersApi: jasmine.SpyObj<UserManagementService>;

  beforeEach(() => {
    usersApi = jasmine.createSpyObj('UserManagementService', [
      'listUsers',
      'listGroups',
      'getUser',
    ]);
    usersApi.listUsers.and.returnValue(of({ items: [reviewer], pagination }));
    usersApi.listGroups.and.returnValue(
      of([{ id: 1, name: 'reviewer', permissions: [] }]),
    );

    TestBed.configureTestingModule({
      providers: [
        UsersDirectoryStore,
        { provide: UserManagementService, useValue: usersApi },
        { provide: ToastService, useValue: { error: () => undefined } },
      ],
    });
    store = TestBed.inject(UsersDirectoryStore);
  });

  it('loads the first page and the range label', () => {
    store.init();

    expect(store.items()[0]?.email).toBe('reviewer@nbs.go.tz');
    expect(store.pageRangeLabel()).toBe('1–10 of 12');
    expect(store.groups()[0]?.name).toBe('reviewer');
    expect(store.summaryCounts().active).toBe(1);
  });

  it('sends an active-only filter and flips the email sort', () => {
    store.init();
    store.setActiveFilter('yes');
    store.toggleOrdering('email');

    expect(usersApi.listUsers).toHaveBeenCalledWith(
      jasmine.objectContaining({ isActive: true, ordering: '-email', page: 1 }),
    );
    expect(store.sortIndicator('email')).toBe('↓');
  });

  it('keeps the error when the directory request fails', () => {
    usersApi.listUsers.and.returnValue(
      throwError(() => new ApiError('Directory unavailable', 500)),
    );

    store.load();

    expect(store.listError()).toBe('Directory unavailable');
    expect(store.listLoading()).toBeFalse();
  });
});
