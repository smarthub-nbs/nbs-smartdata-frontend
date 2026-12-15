import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { fieldErrorsFromApi } from '@app/core/utils/api-field-errors.util';
import { AdminDatasetTagLink } from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';
import { SelectOption } from '@shared/ui';

@Injectable()
export class DatasetTagLinksService {
  private readonly workflow = inject(AdminDatasetWorkflowService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalog = signal<{ id: string; name: string }[]>([]);
  private datasetId = '';
  private onChanged: (() => void) | null = null;
  private readonly allowCreate = signal(false);

  readonly name = signal('');
  readonly selectedId = signal('');
  readonly links = signal<AdminDatasetTagLink[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly fieldError = signal('');
  readonly linking = signal(false);
  readonly confirmingId = signal('');

  readonly selectOptions = computed<SelectOption[]>(() =>
    this.available().map((tag) => ({ label: tag.name, value: tag.id })),
  );

  readonly available = computed(() => {
    const linkedIds = new Set(this.links().map((link) => link.tagId));
    return this.catalog().filter((tag) => !linkedIds.has(tag.id));
  });

  readonly canLink = computed(() => {
    if (this.linking()) {
      return false;
    }
    if (this.allowCreate()) {
      return this.name().trim().length > 0;
    }
    return this.selectedId().length > 0;
  });

  bind(datasetId: string, canCreate: boolean, onChanged: () => void): void {
    this.datasetId = datasetId;
    this.allowCreate.set(canCreate);
    this.onChanged = onChanged;
    this.name.set('');
    this.selectedId.set('');
    this.fieldError.set('');
    this.confirmingId.set('');
    this.load(datasetId);
  }

  setCatalog(tags: { id: string; name: string }[]): void {
    this.catalog.set(tags);
  }

  setName(value: string): void {
    this.fieldError.set('');
    this.name.set(value);
  }

  setSelectedId(tagId: string): void {
    this.fieldError.set('');
    this.selectedId.set(tagId);
  }

  load(datasetId = this.datasetId): void {
    this.loading.set(true);
    this.error.set('');
    this.workflow
      .listTagLinks(datasetId)
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (links) => this.links.set(links),
        error: () =>
          this.error.set('Could not load linked tags for this dataset.'),
      });
  }

  submit(): void {
    this.fieldError.set('');
    if (this.allowCreate()) {
      const value = this.name().trim();
      if (!value) {
        return;
      }
      const existingLink = this.findByName(value);
      if (existingLink) {
        this.fieldError.set(
          `"${existingLink.tagName}" is already linked to this dataset.`,
        );
        return;
      }
      this.run({ tagName: value });
      return;
    }

    const tagId = this.selectedId();
    if (!tagId) {
      return;
    }
    const existingLink = this.links().find((link) => link.tagId === tagId);
    if (existingLink) {
      this.fieldError.set(
        `"${existingLink.tagName}" is already linked to this dataset.`,
      );
      return;
    }
    this.run({ tagId });
  }

  requestUnlink(linkId: string): void {
    this.confirmingId.set(linkId);
  }

  cancelUnlink(): void {
    this.confirmingId.set('');
  }

  isLast(linkId: string): boolean {
    return this.links().length === 1 && this.links()[0]?.linkId === linkId;
  }

  confirmUnlink(link: AdminDatasetTagLink): void {
    this.confirmingId.set('');
    this.linking.set(true);
    this.workflow
      .unlinkTag(link.linkId)
      .pipe(
        finalize(() => this.linking.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.load(this.datasetId);
          this.onChanged?.();
        },
        error: (error: unknown) =>
          this.fieldError.set(this.resolveError(error)),
      });
  }

  private run(options: { tagId?: string; tagName?: string }): void {
    const request$ = options.tagId
      ? this.workflow.linkTagById(this.datasetId, options.tagId)
      : this.workflow.linkTagByName(
          this.datasetId,
          options.tagName ?? '',
          this.allowCreate(),
        );

    this.linking.set(true);
    request$
      .pipe(
        finalize(() => this.linking.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.name.set('');
          this.selectedId.set('');
          this.load(this.datasetId);
          this.onChanged?.();
        },
        error: (error: unknown) =>
          this.fieldError.set(this.resolveError(error)),
      });
  }

  private findByName(name: string): AdminDatasetTagLink | undefined {
    const normalizedName = name.trim().toLowerCase();
    const normalizedSlug = normalizedName
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return this.links().find(
      (link) =>
        link.tagName.trim().toLowerCase() === normalizedName ||
        link.tagSlug === normalizedSlug,
    );
  }

  private resolveError(error: unknown): string {
    const fieldErrors = fieldErrorsFromApi(error);
    const message =
      fieldErrors['tag_id'] ?? fieldErrors['tag_name'] ?? fieldErrors['name'];
    if (message) {
      return message;
    }
    if (error instanceof ApiError) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return 'Failed to update tags.';
  }
}
