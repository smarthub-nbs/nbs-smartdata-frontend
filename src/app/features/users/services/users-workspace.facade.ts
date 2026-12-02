import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize, switchMap } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { AuthService } from '@app/core/services/auth.service';
import { ToastService } from '@app/core/services/toast.service';
import {
  AssignGroupsPayload,
  CreateUserPayload,
  ManagedUserDetail,
  TriStateFilter,
  UpdateUserPayload,
  UserOrderingField,
} from '@app/features/users/models/user-management.model';
import { UserManagementService } from '@app/features/users/services/user-management.service';
import {
  UsersDirectoryStore,
  UsersWorkspaceInitialState,
} from '@app/features/users/services/users-directory.store';

export type { UsersWorkspaceInitialState };

@Injectable()
export class UsersWorkspaceFacade {
  private readonly usersApi = inject(UserManagementService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly directory = inject(UsersDirectoryStore);

  private readonly _actionLoading = signal('');
  private readonly _showCreateForm = signal(false);
  private readonly _mutations = signal(0);

  readonly items = this.directory.items;
  readonly pagination = this.directory.pagination;
  readonly groups = this.directory.groups;
  readonly groupsLoading = this.directory.groupsLoading;
  readonly groupsError = this.directory.groupsError;
  readonly selectedUser = this.directory.selectedUser;
  readonly detailLoading = this.directory.detailLoading;
  readonly searchTerm = this.directory.searchTerm;
  readonly groupFilter = this.directory.groupFilter;
  readonly activeFilter = this.directory.activeFilter;
  readonly verifiedFilter = this.directory.verifiedFilter;
  readonly ordering = this.directory.ordering;
  readonly currentPage = this.directory.currentPage;
  readonly listLoading = this.directory.listLoading;
  readonly listError = this.directory.listError;
  readonly selectedId = this.directory.selectedId;
  readonly hasActiveFilters = this.directory.hasActiveFilters;
  readonly pageRangeLabel = this.directory.pageRangeLabel;
  readonly summaryCounts = this.directory.summaryCounts;
  readonly actionLoading = this._actionLoading.asReadonly();
  readonly showCreateForm = this._showCreateForm.asReadonly();
  readonly mutations = this._mutations.asReadonly();
  readonly currentUserId = computed(() => this.auth.user()?.id ?? '');

  init(initial?: UsersWorkspaceInitialState): void {
    this._showCreateForm.set(false);
    this.directory.init(initial);
  }

  search(term: string): void {
    this.directory.search(term);
  }

  setGroupFilter(group: string): void {
    this.directory.setGroupFilter(group);
  }

  setActiveFilter(filter: TriStateFilter): void {
    this.directory.setActiveFilter(filter);
  }

  setVerifiedFilter(filter: TriStateFilter): void {
    this.directory.setVerifiedFilter(filter);
  }

  clearFilters(): void {
    this.directory.clearFilters();
  }

  setOrdering(ordering: UserOrderingField): void {
    this.directory.setOrdering(ordering);
  }

  toggleOrdering(field: 'email' | 'created_at' | 'last_login_at'): void {
    this.directory.toggleOrdering(field);
  }

  sortIndicator(field: 'email' | 'created_at' | 'last_login_at'): string {
    return this.directory.sortIndicator(field);
  }

  goToPreviousPage(): void {
    this.directory.goToPreviousPage();
  }

  goToNextPage(): void {
    this.directory.goToNextPage();
  }

  openCreateForm(): void {
    this.directory.clearSelection();
    this._showCreateForm.set(true);
  }

  closeCreateForm(): void {
    this._showCreateForm.set(false);
  }

  selectUser(id: string): void {
    this._showCreateForm.set(false);
    this.directory.selectUser(id);
  }

  clearSelection(): void {
    this.directory.clearSelection();
  }

  createUser(payload: CreateUserPayload): void {
    this._actionLoading.set('create');
    this.usersApi
      .createUser(payload)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.toast.success('User created successfully.');
          this._showCreateForm.set(false);
          this.directory.setSelected(user);
          this.refreshAfterMutation();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  updateUser(id: string, payload: UpdateUserPayload): void {
    this._actionLoading.set('update');
    this.usersApi
      .updateUser(id, payload)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.toast.success('User updated.');
          this.directory.setSelected(user);
          this.refreshAfterMutation();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  assignGroups(id: string, payload: AssignGroupsPayload): void {
    this._actionLoading.set('groups');
    this.usersApi
      .assignGroups(id, payload)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.toast.success('Groups updated.');
          this.directory.setSelected(user);
          this.refreshAfterMutation();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  /** Persists editable profile fields and group membership in one user action. */
  saveUserChanges(
    id: string,
    profile: UpdateUserPayload | null,
    groups: string[] | null,
  ): void {
    if (!profile && !groups) {
      return;
    }

    let request$: Observable<ManagedUserDetail>;
    if (profile && groups) {
      request$ = this.usersApi
        .updateUser(id, profile)
        .pipe(switchMap(() => this.usersApi.assignGroups(id, { groups })));
    } else if (profile) {
      request$ = this.usersApi.updateUser(id, profile);
    } else {
      request$ = this.usersApi.assignGroups(id, { groups: groups ?? [] });
    }

    this._actionLoading.set('save');
    request$
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.toast.success('Changes saved.');
          this.directory.setSelected(user);
          this.refreshAfterMutation();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  deactivateUser(id: string): void {
    this._actionLoading.set('deactivate');
    this.usersApi
      .deactivateUser(id)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.toast.success('User deactivated.');
          this.directory.setSelected(user);
          this.refreshAfterMutation();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  reactivateUser(id: string): void {
    this._actionLoading.set('reactivate');
    this.usersApi
      .reactivateUser(id)
      .pipe(
        finalize(() => this._actionLoading.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.toast.success('User reactivated.');
          this.directory.setSelected(user);
          this.refreshAfterMutation();
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  retryLoadUsers(): void {
    this.directory.load(this.directory.selectedUser()?.id);
  }

  retryLoadGroups(): void {
    this.directory.loadGroups();
  }

  private refreshAfterMutation(): void {
    this._mutations.update((count) => count + 1);
    this.directory.load(this.directory.selectedUser()?.id);
  }

  private showError(error: unknown): void {
    this.toast.error(this.resolveErrorMessage(error));
  }

  private resolveErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return 'Request failed.';
  }
}
