import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AdminDatasetRecord,
  BackendAdminCategory,
  BackendAdminTag,
  DatasetWorkflowStatus,
} from '@app/features/admin/models/admin-dataset.model';
import { DatasetTagLinks } from '@app/features/admin/services/dataset-tag-links';
import {
  workflowStatusBadgeVariant,
  workflowStatusLabel,
} from '@app/features/admin/utils/admin-workflow-status.util';
import {
  canSubmitDataset,
  missingDatasetRequirements,
  workflowNextAction,
} from '@app/features/admin/utils/dataset-workflow-actions.util';
import { DatasetMetadataEditorComponent } from '@app/features/admin/components/dataset-metadata-editor.component';
import { DatasetResourceManagerComponent } from '@app/features/admin/components/dataset-resource-manager.component';
import { DatasetActivityLogComponent } from '@app/features/admin/components/dataset-activity-log.component';
import { UserManagementService } from '@app/features/users/services/user-management.service';
import { ManagedUser } from '@app/features/users/models/user-management.model';
import {
  AlertComponent,
  BadgeComponent,
  ButtonComponent,
  IconComponent,
  ModalComponent,
  NbsSwapEnterDirective,
  SelectInputComponent,
  SelectOption,
  TextInputComponent,
} from '@shared/ui';
import { BadgeVariant } from '@shared/ui/models/badge-variant.model';

@Component({
  selector: 'app-dataset-workflow-detail',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    IconComponent,
    NbsSwapEnterDirective,
    SelectInputComponent,
    TextInputComponent,
    DatasetMetadataEditorComponent,
    DatasetResourceManagerComponent,
    DatasetActivityLogComponent,
    ModalComponent,
  ],
  templateUrl: './dataset-workflow-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DatasetTagLinks],
})
export class DatasetWorkflowDetailComponent {
  readonly record = input.required<AdminDatasetRecord>();
  readonly categories = input.required<BackendAdminCategory[]>();
  readonly tags = input<BackendAdminTag[]>([]);
  readonly canCreateTags = input(false);
  readonly categoriesLoading = input(false);
  readonly categoriesError = input<string | null>(null);
  readonly canReview = input(false);
  readonly canPublish = input(false);
  readonly actionLoading = input('');
  readonly publishedId = input('');

  readonly dirtyChange = output<boolean>();
  readonly submitForReview = output<string>();
  readonly approve = output<string>();
  readonly reject = output<string>();
  readonly publish = output<string>();
  readonly unpublish = output<string>();
  readonly transferOwner = output<{ datasetId: string; newOwnerId: string }>();
  readonly uploadFile = output<File>();
  readonly metadataSaved = output<void>();
  readonly categoryChange = output<string>();
  readonly tagsChanged = output<void>();
  readonly resourcesChanged = output<void>();
  readonly deleteDataset = output<string>();

  private readonly usersApi = inject(UserManagementService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly datasetTags = inject(DatasetTagLinks);
  private readonly metadataEditor = viewChild(DatasetMetadataEditorComponent);
  private readonly activityLog = viewChild(DatasetActivityLogComponent);
  private readonly resourceManager = viewChild(DatasetResourceManagerComponent);
  private readonly fileInput =
    viewChild<ElementRef<HTMLInputElement>>('fileInput');
  private readonly overviewAnchor =
    viewChild<ElementRef<HTMLElement>>('overviewAnchor');
  private readonly tagSection =
    viewChild<ElementRef<HTMLElement>>('tagSection');
  private readonly metadataAnchor =
    viewChild<ElementRef<HTMLElement>>('metadataAnchor');
  private readonly filesAnchor =
    viewChild<ElementRef<HTMLElement>>('filesAnchor');
  private readonly activityAnchor =
    viewChild<ElementRef<HTMLElement>>('activityAnchor');

  protected readonly metadataDirty = signal(false);
  protected readonly pendingCategoryId = signal('');
  protected readonly editMode = signal(false);
  protected readonly activeSectionNav = signal('overview');
  protected readonly transferOpen = signal(false);
  protected readonly transferQuery = signal('');
  protected readonly transferUsers = signal<ManagedUser[]>([]);
  protected readonly transferLoading = signal(false);
  protected readonly selectedOwnerId = signal('');

  protected readonly categoryDirty = computed(
    () =>
      this.pendingCategoryId() !== '' &&
      this.pendingCategoryId() !== this.currentCategoryId(),
  );

  constructor() {
    effect(
      () => {
        const record = this.record();
        this.editMode.set(false);
        this.pendingCategoryId.set(this.currentCategoryId());
        this.activeSectionNav.set('overview');
        this.datasetTags.setCatalog(this.tags());
        this.datasetTags.bind(record.id, this.canCreateTags(), () =>
          this.tagsChanged.emit(),
        );
      },
      { allowSignalWrites: true },
    );

    effect(() => {
      const dirty = this.metadataDirty() || this.categoryDirty();
      this.dirtyChange.emit(dirty);
    });
  }

  protected readonly canModifyFinalized = computed(
    () => this.canReview() || this.canPublish(),
  );

  private readonly isFinalized = computed(() => {
    const status = this.record().status;
    return status === 'approved' || status === 'published';
  });

  protected readonly isFinalizedReadOnly = computed(
    () => this.isFinalized() && !this.editMode(),
  );

  protected readonly contentEditable = computed(() => {
    const status = this.record().status;
    if (status === 'draft' || status === 'rejected') {
      return true;
    }
    if (this.isFinalized()) {
      return this.editMode() && this.canModifyFinalized();
    }
    return this.canReview();
  });

  protected readonly showResourceManager = computed(() => {
    if (!this.canReview()) {
      return false;
    }
    return !this.isFinalizedReadOnly();
  });

  protected readonly showFilesSection = computed(() => {
    const record = this.record();
    return (
      this.showResourceManager() || (this.contentEditable() && !record.hasFile)
    );
  });

  protected readonly sectionNavItems = computed(() => {
    const items = [
      { key: 'overview', label: 'Overview' },
      { key: 'tags', label: 'Tags' },
      { key: 'metadata', label: 'Details' },
    ];
    if (this.showFilesSection()) {
      items.push({ key: 'files', label: 'Files' });
    }
    items.push({ key: 'activity', label: 'Activity' });
    return items;
  });

  protected readonly categorySelectOptions = computed<SelectOption[]>(() =>
    this.categories().map((category) => ({
      label: category.name,
      value: category.id,
    })),
  );

  protected startEditing(): void {
    this.editMode.set(true);
  }

  protected stopEditing(): void {
    if (this.metadataDirty()) {
      this.discardMetadata();
    }
    this.resetCategorySelection();
    this.datasetTags.setName('');
    this.datasetTags.setSelectedId('');
    this.editMode.set(false);
  }

  protected readonly canEditFinalized = computed(
    () => this.isFinalizedReadOnly() && this.canModifyFinalized(),
  );

  protected readonly currentCategoryId = computed(() => {
    const categorySlug = this.record().categorySlug;
    if (!categorySlug) {
      return '';
    }
    return (
      this.categories().find((category) => category.slug === categorySlug)
        ?.id ?? ''
    );
  });

  protected showRequirements(record: AdminDatasetRecord): boolean {
    return (
      (record.status === 'draft' || record.status === 'rejected') &&
      !this.canSubmit(record)
    );
  }

  protected requirementItems(record: AdminDatasetRecord): {
    key: string;
    label: string;
    complete: boolean;
    focus: () => void;
  }[] {
    return [
      {
        key: 'metadata',
        label: 'Metadata',
        complete: record.hasMetadata,
        focus: () => this.focusMetadata(),
      },
      {
        key: 'tag',
        label: 'Tag',
        complete: record.hasTag,
        focus: () => this.focusTagSection(),
      },
      {
        key: 'file',
        label: 'Primary file',
        complete: record.hasFile,
        focus: () => this.focusFileUpload(),
      },
    ];
  }

  protected readonly nextActionText = computed(() =>
    workflowNextAction(this.record(), this.canReview(), this.canPublish()),
  );

  isMetadataDirty(): boolean {
    return this.metadataEditor()?.isDirty() ?? false;
  }

  discardMetadata(): void {
    this.metadataEditor()?.discardChanges();
  }

  discardUnsavedChanges(): void {
    this.discardMetadata();
    this.resetCategorySelection();
  }

  protected onMetadataDirtyChange(dirty: boolean): void {
    this.metadataDirty.set(dirty);
  }

  protected focusMetadata(): void {
    this.activeSectionNav.set('metadata');
    this.metadataEditor()?.scrollIntoView();
  }

  protected focusFileUpload(): void {
    this.activeSectionNav.set('files');
    this.resourceManager()?.open();
    this.filesAnchor()?.nativeElement.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
    this.fileInput()?.nativeElement.click();
  }

  protected focusTagSection(): void {
    this.goToSection('tags');
  }

  protected goToSection(key: string): void {
    this.activeSectionNav.set(key);
    if (key === 'activity') {
      this.activityLog()?.open();
    } else if (key === 'files') {
      this.resourceManager()?.open();
    }
    this.sectionElement(key)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  protected requirementChipClasses(complete: boolean): string {
    const base =
      'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-nbs-primary/40 motion-reduce:transition-none';
    return complete
      ? `${base} bg-nbs-primary/10 text-nbs-primary`
      : `${base} bg-nbs-surface text-nbs-muted hover:bg-nbs-surface`;
  }

  protected sectionTabClasses(key: string): string {
    const base =
      'cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-nbs-primary/40 motion-reduce:transition-none';
    return this.activeSectionNav() === key
      ? `${base} bg-nbs-primary/10 text-nbs-primary`
      : `${base} text-nbs-muted hover:bg-nbs-surface hover:text-nbs-ink`;
  }

  private sectionElement(key: string): HTMLElement | undefined {
    switch (key) {
      case 'overview':
        return this.overviewAnchor()?.nativeElement;
      case 'tags':
        return this.tagSection()?.nativeElement;
      case 'metadata':
        return this.metadataAnchor()?.nativeElement;
      case 'files':
        return this.filesAnchor()?.nativeElement;
      case 'activity':
        return this.activityAnchor()?.nativeElement;
      default:
        return undefined;
    }
  }

  protected onCategoryModelChange(value: string): void {
    this.pendingCategoryId.set(value);
  }

  protected resetCategorySelection(): void {
    this.pendingCategoryId.set(this.currentCategoryId());
  }

  protected saveCategory(): void {
    const categoryId = this.pendingCategoryId();
    if (categoryId && categoryId !== this.currentCategoryId()) {
      this.categoryChange.emit(categoryId);
    }
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file) {
      this.uploadFile.emit(file);
    }
  }

  protected canSubmit(record: AdminDatasetRecord): boolean {
    return canSubmitDataset(record);
  }

  protected canReviewRecord(record: AdminDatasetRecord): boolean {
    return record.status === 'in_review' && this.canReview();
  }

  protected canPublishRecord(record: AdminDatasetRecord): boolean {
    return record.status === 'approved' && this.canPublish();
  }

  protected canUnpublishRecord(record: AdminDatasetRecord): boolean {
    return record.status === 'published' && this.canPublish();
  }

  protected canTransferOwner(): boolean {
    return this.canReview();
  }

  protected searchTransferUsers(): void {
    const q = this.transferQuery().trim();
    if (!q) {
      this.transferUsers.set([]);
      return;
    }
    this.transferLoading.set(true);
    this.usersApi
      .listUsers({ q, isActive: true, page: 1, pageSize: 10 })
      .pipe(
        finalize(() => this.transferLoading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => this.transferUsers.set(response.items),
        error: () => this.transferUsers.set([]),
      });
  }

  protected confirmTransfer(): void {
    const ownerId = this.selectedOwnerId();
    if (!ownerId) {
      return;
    }
    this.transferOwner.emit({
      datasetId: this.record().id,
      newOwnerId: ownerId,
    });
    this.transferOpen.set(false);
    this.selectedOwnerId.set('');
    this.transferQuery.set('');
    this.transferUsers.set([]);
  }

  protected closeTransfer(): void {
    this.transferOpen.set(false);
    this.selectedOwnerId.set('');
    this.transferQuery.set('');
    this.transferUsers.set([]);
  }

  protected ownerRowClasses(userId: string): string {
    const base =
      'flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-nbs-surface';
    return this.selectedOwnerId() === userId
      ? `${base} bg-nbs-primary/5`
      : base;
  }

  protected missingRequirements(record: AdminDatasetRecord): string[] {
    return missingDatasetRequirements(record);
  }

  protected submitBlockedReason(record: AdminDatasetRecord): string {
    if (record.status !== 'draft' && record.status !== 'rejected') {
      return '';
    }
    if (this.canSubmit(record)) {
      return '';
    }
    const missing = this.missingRequirements(record);
    if (missing.length > 0) {
      return `Missing: ${missing.join(', ')}`;
    }
    return '';
  }

  protected statusBadgeVariant(status: DatasetWorkflowStatus): BadgeVariant {
    return workflowStatusBadgeVariant(status);
  }

  hasUnsavedChanges(): boolean {
    return this.isMetadataDirty() || this.categoryDirty();
  }

  protected statusLabel(status: DatasetWorkflowStatus): string {
    return workflowStatusLabel(status);
  }

  reloadTagLinks(): void {
    this.datasetTags.load(this.record().id);
  }
}
