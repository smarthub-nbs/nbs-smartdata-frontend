import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ToastService } from '@app/core/services/toast.service';
import { fieldErrorsFromApi } from '@app/core/utils/api-field-errors.util';
import {
  BackendAdminCategory,
  BackendAdminRegion,
  BackendAdminTag,
} from '@app/features/admin/models/admin-dataset.model';
import { AdminTaxonomyStore } from '@app/features/admin/services/admin-taxonomy.store';
import {
  TAXONOMY_KINDS,
  TAXONOMY_KIND_COPY,
  TaxonomyKind,
  TaxonomyNamedItem,
  filterNamedItems,
  hasDuplicateName,
} from '@app/features/admin/utils/taxonomy-kind.util';
import {
  ButtonComponent,
  EmptyStateComponent,
  IconComponent,
} from '@shared/ui';
import { formControlClasses } from '@shared/ui/utils/form-control-styles';

interface EditState {
  kind: TaxonomyKind;
  id: string;
  name: string;
}

@Component({
  selector: 'app-taxonomy-manager',
  standalone: true,
  imports: [FormsModule, ButtonComponent, EmptyStateComponent, IconComponent],
  templateUrl: './taxonomy-manager.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxonomyManagerComponent implements OnInit {
  readonly embedded = input(false);

  private readonly taxonomy = inject(AdminTaxonomyStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  ngOnInit(): void {
    if (this.embedded()) {
      this.taxonomy.ensureLoaded();
    }
  }

  protected readonly kinds = TAXONOMY_KINDS;
  protected readonly inputClass = formControlClasses({ height: 'md' });
  protected readonly searchClass = formControlClasses({
    height: 'md',
    padding: 'pl-9 pr-3',
  });

  protected readonly expanded = signal(false);
  protected readonly activeKind = signal<TaxonomyKind>('category');
  protected readonly query = signal('');
  protected readonly newName = signal('');
  protected readonly actionId = signal('');
  protected readonly actionError = signal('');
  protected readonly editing = signal<EditState | null>(null);
  protected readonly confirmingId = signal('');

  protected readonly error = computed(
    () => this.actionError() || this.taxonomy.error() || '',
  );
  protected readonly loading = this.taxonomy.loading;
  protected readonly copy = computed(
    () => TAXONOMY_KIND_COPY[this.activeKind()],
  );
  protected readonly items = computed(() =>
    this.itemsForKind(this.activeKind()),
  );
  protected readonly visibleItems = computed(() =>
    filterNamedItems(this.items(), this.query()),
  );

  protected toggle(): void {
    this.expanded.update((open) => !open);
    if (this.expanded()) {
      this.taxonomy.ensureLoaded();
    }
  }

  protected setKind(kind: TaxonomyKind): void {
    if (kind === this.activeKind()) {
      return;
    }
    this.activeKind.set(kind);
    this.newName.set('');
    this.query.set('');
    this.actionError.set('');
    this.cancelEdit();
    this.cancelDelete();
  }

  protected kindCopy(kind: TaxonomyKind) {
    return TAXONOMY_KIND_COPY[kind];
  }

  protected itemCount(kind: TaxonomyKind): number {
    return this.itemsForKind(kind).length;
  }

  protected tabClasses(kind: TaxonomyKind): string {
    const base =
      'inline-flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-nbs-primary/40';
    return kind === this.activeKind()
      ? `${base} bg-nbs-primary/10 text-nbs-primary`
      : `${base} text-slate-600 hover:bg-slate-100 hover:text-slate-900`;
  }

  protected isEditing(id: string): boolean {
    const editing = this.editing();
    return editing?.kind === this.activeKind() && editing.id === id;
  }

  protected startEdit(item: TaxonomyNamedItem): void {
    this.confirmingId.set('');
    this.editing.set({
      kind: this.activeKind(),
      id: item.id,
      name: item.name,
    });
  }

  protected cancelEdit(): void {
    this.editing.set(null);
  }

  protected updateEditName(name: string): void {
    const current = this.editing();
    if (current) {
      this.editing.set({ ...current, name });
    }
  }

  protected addItem(): void {
    const name = this.newName().trim();
    if (!name) {
      return;
    }
    const copy = this.copy();
    if (hasDuplicateName(this.items(), name)) {
      this.showWarning(copy.duplicate);
      return;
    }
    this.actionError.set('');
    this.actionId.set('new-item');
    this.createRequest(name)
      .pipe(
        finalize(() => this.actionId.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.newName.set('');
          this.toast.success(copy.created);
        },
        error: (error: unknown) =>
          this.showErrorMessage(this.resolveFieldError(error, 'name')),
      });
  }

  protected saveEdit(): void {
    const editing = this.editing();
    if (!editing?.name.trim()) {
      return;
    }
    const copy = this.copy();
    if (hasDuplicateName(this.items(), editing.name, editing.id)) {
      this.showWarning(copy.duplicate);
      return;
    }
    this.actionError.set('');
    this.actionId.set(editing.id);
    this.updateRequest(editing.id, editing.name.trim())
      .pipe(
        finalize(() => this.actionId.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.editing.set(null);
          this.toast.success(copy.renamed);
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  protected requestDelete(id: string): void {
    this.editing.set(null);
    this.confirmingId.set(id);
  }

  protected cancelDelete(): void {
    this.confirmingId.set('');
  }

  protected confirmDelete(id: string): void {
    this.confirmingId.set('');
    this.actionError.set('');
    this.actionId.set(id);
    const copy = this.copy();
    this.deleteRequest(id)
      .pipe(
        finalize(() => this.actionId.set('')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.toast.success(copy.deleted),
        error: (error: unknown) => this.showError(error),
      });
  }

  private itemsForKind(kind: TaxonomyKind): TaxonomyNamedItem[] {
    if (kind === 'category') {
      return this.taxonomy.categories();
    }
    if (kind === 'tag') {
      return this.taxonomy.tags();
    }
    return this.taxonomy.regions();
  }

  private createRequest(
    name: string,
  ): Observable<BackendAdminCategory | BackendAdminTag | BackendAdminRegion> {
    const kind = this.activeKind();
    if (kind === 'category') {
      return this.taxonomy.createCategory(name);
    }
    if (kind === 'tag') {
      return this.taxonomy.createTag(name);
    }
    return this.taxonomy.createRegion(name);
  }

  private updateRequest(
    id: string,
    name: string,
  ): Observable<BackendAdminCategory | BackendAdminTag | BackendAdminRegion> {
    const kind = this.activeKind();
    if (kind === 'category') {
      return this.taxonomy.updateCategory(id, name);
    }
    if (kind === 'tag') {
      return this.taxonomy.updateTag(id, name);
    }
    return this.taxonomy.updateRegion(id, name);
  }

  private deleteRequest(id: string): Observable<void> {
    const kind = this.activeKind();
    if (kind === 'category') {
      return this.taxonomy.deleteCategory(id);
    }
    if (kind === 'tag') {
      return this.taxonomy.deleteTag(id);
    }
    return this.taxonomy.deleteRegion(id);
  }

  private resolveFieldError(error: unknown, field: string): string {
    const fieldErrors = fieldErrorsFromApi(error);
    return fieldErrors[field] ?? this.resolveError(error);
  }

  private resolveError(error: unknown): string {
    if (error instanceof ApiError) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return 'Request failed.';
  }

  private showError(error: unknown): void {
    this.showErrorMessage(this.resolveError(error));
  }

  private showWarning(message: string): void {
    this.actionError.set(message);
    this.toast.warning(message);
  }

  private showErrorMessage(message: string): void {
    this.actionError.set(message);
    this.toast.error(message);
  }
}
