import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ManagedUser, UserManagementService } from '@app/features/users';
import { ButtonComponent, ModalComponent } from '@shared/ui';

@Component({
  selector: 'app-dataset-owner-transfer',
  imports: [FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './dataset-owner-transfer.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetOwnerTransferComponent {
  readonly datasetId = input.required<string>();
  readonly transferring = input(false);

  readonly closed = output<void>();
  readonly transferOwner = output<{ datasetId: string; newOwnerId: string }>();

  private readonly usersApi = inject(UserManagementService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly query = signal('');
  protected readonly users = signal<ManagedUser[]>([]);
  protected readonly loading = signal(false);
  protected readonly selectedOwnerId = signal('');

  protected search(): void {
    const q = this.query().trim();
    if (!q) {
      this.users.set([]);
      return;
    }
    this.loading.set(true);
    this.usersApi
      .listUsers({ q, isActive: true, page: 1, pageSize: 10 })
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => this.users.set(response.items),
        error: () => this.users.set([]),
      });
  }

  protected confirm(): void {
    const ownerId = this.selectedOwnerId();
    if (!ownerId) {
      return;
    }
    this.transferOwner.emit({
      datasetId: this.datasetId(),
      newOwnerId: ownerId,
    });
    this.dismiss();
  }

  protected dismiss(): void {
    this.selectedOwnerId.set('');
    this.query.set('');
    this.users.set([]);
    this.closed.emit();
  }

  protected ownerRowClasses(userId: string): string {
    const base =
      'flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-nbs-surface';
    return this.selectedOwnerId() === userId
      ? `${base} bg-nbs-primary/5`
      : base;
  }
}
