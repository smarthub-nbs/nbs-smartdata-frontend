import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AdminDatasetDraft,
  BackendAdminCategory,
  BackendAdminTag,
  DatasetFrequencyValue,
  METADATA_TITLE_MAX_LENGTH,
} from '@app/features/admin/models/admin-dataset.model';
import { FREQUENCY_OPTIONS } from '@app/features/admin/utils/admin-frequency.util';
import { YEAR_OPTIONS } from '@app/features/admin/utils/admin-year.util';
import {
  DATASET_UPLOAD_ACCEPT,
  validateDatasetUpload,
} from '@app/features/admin/utils/dataset-upload.util';
import {
  ButtonComponent,
  FormFieldComponent,
  IconComponent,
  SelectInputComponent,
  SelectOption,
} from '@shared/ui';
import { TextInputComponent } from '@shared/ui/form/text-input.component';

export interface CreateDraftPayload {
  draft: AdminDatasetDraft;
  file: File | null;
}

@Component({
  selector: 'app-dataset-create-draft',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ButtonComponent,
    IconComponent,
    TextInputComponent,
    SelectInputComponent,
    FormFieldComponent,
  ],
  templateUrl: './dataset-create-draft.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetCreateDraftComponent {
  readonly categories = input.required<BackendAdminCategory[]>();
  readonly tags = input<BackendAdminTag[]>([]);
  readonly canCreateTags = input(false);
  readonly categoriesLoading = input(false);
  readonly categoriesError = input<string | null>(null);
  readonly creating = input(false);
  readonly presentation = input<'modal' | 'inline' | 'accordion'>('accordion');

  readonly draftCreate = output<CreateDraftPayload>();

  private readonly fb = inject(FormBuilder);
  private readonly root = viewChild<ElementRef<HTMLElement>>('root');
  private readonly file = signal<File | null>(null);
  private readonly fileInput =
    viewChild<ElementRef<HTMLInputElement>>('fileInput');

  protected readonly expanded = signal(false);
  protected readonly fileError = signal('');
  protected readonly uploadAccept = DATASET_UPLOAD_ACCEPT;
  protected readonly frequencyOptions: SelectOption[] = [...FREQUENCY_OPTIONS];
  protected readonly yearOptions: SelectOption[] = [...YEAR_OPTIONS];

  protected readonly categoryOptions = computed<SelectOption[]>(() =>
    this.categories().map((category) => ({
      label: category.name,
      value: category.id,
    })),
  );

  protected readonly tagOptions = computed<SelectOption[]>(() =>
    this.tags().map((tag) => ({
      label: tag.name,
      value: tag.name,
    })),
  );

  protected readonly form = this.fb.nonNullable.group({
    categoryId: ['', Validators.required],
    title: [
      '',
      [Validators.required, Validators.maxLength(METADATA_TITLE_MAX_LENGTH)],
    ],
    description: ['', Validators.required],
    license: ['', Validators.required],
    frequency: this.fb.nonNullable.control<DatasetFrequencyValue>(
      'annual',
      Validators.required,
    ),
    region: ['National', Validators.required],
    year: [String(new Date().getFullYear()), Validators.required],
    tagName: ['', Validators.required],
  });

  constructor() {
    this.form.controls.categoryId.markAsUntouched();
  }

  toggle(): void {
    this.expanded.update((open) => !open);
    const first = this.categories()[0];
    if (this.expanded() && !this.form.controls.categoryId.value && first) {
      this.form.controls.categoryId.setValue(first.id);
    }
  }

  open(): void {
    if (!this.expanded()) {
      this.toggle();
      afterNextRender(() => this.scrollIntoView());
      return;
    }
    this.scrollIntoView();
  }

  close(): void {
    this.expanded.set(false);
  }

  scrollIntoView(): void {
    this.root()?.nativeElement.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const selected = input.files?.[0] ?? null;
    if (!selected) {
      this.file.set(null);
      this.fileError.set('');
      return;
    }

    const message = validateDatasetUpload(selected);
    if (message) {
      input.value = '';
      this.file.set(null);
      this.fileError.set(message);
      return;
    }

    this.fileError.set('');
    this.file.set(selected);
  }

  protected controlError(controlName: keyof typeof this.form.controls): string {
    const control = this.form.controls[controlName];
    if (!control.touched) {
      return '';
    }
    if (control.hasError('required')) {
      return 'This field is required.';
    }
    if (control.hasError('maxlength')) {
      const { requiredLength } = control.getError('maxlength') as {
        requiredLength: number;
      };
      return `Must be ${requiredLength} characters or fewer.`;
    }
    return '';
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.fileError()) {
      return;
    }

    const raw = this.form.getRawValue();
    this.draftCreate.emit({
      draft: {
        categoryId: raw.categoryId,
        title: raw.title,
        description: raw.description,
        license: raw.license,
        frequency: raw.frequency,
        region: raw.region,
        year: Number(raw.year),
        tagName: raw.tagName,
      },
      file: this.file(),
    });
  }

  reset(): void {
    this.file.set(null);
    this.fileError.set('');
    const input = this.fileInput()?.nativeElement;
    if (input) {
      input.value = '';
    }
    this.form.reset({
      categoryId: '',
      title: '',
      description: '',
      license: '',
      frequency: 'annual',
      region: 'National',
      year: String(new Date().getFullYear()),
      tagName: '',
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.expanded.set(false);
  }
}
