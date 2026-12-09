import { TestBed } from '@angular/core/testing';
import { AuthService } from '@app/core/auth/auth.service';
import {
  ManagedUser,
  UserListResponse,
} from '@app/features/users/models/user-management.model';
import { UserManagementService } from '@app/features/users/services/user-management.service';
import { ToastService } from '@app/core/services/toast.service';
import { UsersDirectoryStore } from '@app/features/users/services/users-directory.store';
import { UsersWorkspaceStore } from '@app/features/users/services/users-workspace.store';
import { of } from 'rxjs';

const activeUser: ManagedUser = {
  id: 'user-1',
  email: 'member@example.com',
  firstName: 'Member',
  lastName: 'User',
  displayName: 'Member User',
  isActive: true,
  isVerified: true,
  isStaff: false,
  isSuperuser: false,
  accountOrigin: 'staff',
  groups: ['user'],
  createdAt: '2025-01-01T00:00:00Z',
  lastLogin: null,
  lastLoginAt: null,
};

const listResponse: UserListResponse = {
  items: [activeUser],
  pagination: {
    page: 1,
    pageSize: 10,
    totalPages: 1,
    totalItems: 1,
    hasNext: false,
    hasPrevious: false,
    next: null,
    previous: null,
  },
};

describe('UsersWorkspaceStore', () => {
  let store: UsersWorkspaceStore;
  let usersApi: jasmine.SpyObj<UserManagementService>;

  beforeEach(() => {
    usersApi = jasmine.createSpyObj('UserManagementService', [
      'listUsers',
      'listGroups',
      'getUser',
    ]);
    usersApi.listUsers.and.returnValue(of(listResponse));
    usersApi.listGroups.and.returnValue(of([]));

    TestBed.configureTestingModule({
      providers: [
        UsersWorkspaceStore,
        UsersDirectoryStore,
        { provide: UserManagementService, useValue: usersApi },
        {
          provide: ToastService,
          useValue: { error: () => undefined, success: () => undefined },
        },
        {
          provide: AuthService,
          useValue: { user: () => ({ id: 'admin-1' }) },
        },
      ],
    });

    store = TestBed.inject(UsersWorkspaceStore);
  });

  it('loads users on init', () => {
    store.init();

    expect(usersApi.listUsers).toHaveBeenCalled();
    expect(store.items().length).toBe(1);
    expect(store.items()[0]?.email).toBe('member@example.com');
  });

  it('clears filters and reloads the list', () => {
    store.init({ q: 'member' });
    usersApi.listUsers.calls.reset();

    store.clearFilters();

    expect(store.searchTerm()).toBe('');
    expect(usersApi.listUsers).toHaveBeenCalled();
  });
});
