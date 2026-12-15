import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TriStateFilter } from '@app/features/users/models/user-management.model';
import { UsersWorkspaceStore } from '@app/features/users/services/users-workspace.store';
import { formatGroupLabel } from '@app/features/users/utils/user-display.util';
import {
  ButtonComponent,
  IconComponent,
  SelectInputComponent,
  SelectOption,
} from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-user-filters',
  imports: [FormsModule, ButtonComponent, IconComponent, SelectInputComponent],
  templateUrl: './user-filters.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFiltersComponent {
  protected readonly store = inject(UsersWorkspaceStore);

  protected readonly activeOptions: SelectOption<TriStateFilter>[] = [
    { label: 'All', value: 'all' },
    { label: 'Active', value: 'yes' },
    { label: 'Inactive', value: 'no' },
  ];

  protected readonly verifiedOptions: SelectOption<TriStateFilter>[] = [
    { label: 'All', value: 'all' },
    { label: 'Verified', value: 'yes' },
    { label: 'Unverified', value: 'no' },
  ];

  protected groupOptions(): SelectOption[] {
    return [
      { label: 'All groups', value: '' },
      ...this.store.groups().map((group) => ({
        label: formatGroupLabel(group.name),
        value: group.name,
      })),
    ];
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.store.search(value);
  }

  protected onGroupChange(value: string): void {
    this.store.setGroupFilter(value);
  }

  protected onActiveChange(value: TriStateFilter): void {
    this.store.setActiveFilter(value);
  }

  protected onVerifiedChange(value: TriStateFilter): void {
    this.store.setVerifiedFilter(value);
  }

  protected clearFilters(): void {
    this.store.clearFilters();
  }
}
