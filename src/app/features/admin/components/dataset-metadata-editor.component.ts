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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ToastService } from '@app/core/services/toast.service';
import { fieldErrorsFromApi } from '@app/core/utils/api-field-errors.util';
import {
  AdminDatasetMetadata,
  AdminDatasetMetadataForm,
  DatasetFrequencyValue,
  METADATA_TITLE_MAX_LENGTH,
} from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';
import { FREQUENCY_OPTIONS } from '@app/features/admin/utils/admin-frequency.util';
import { YEAR_OPTIONS } from '@app/features/admin/utils/admin-year.util';
import {
  ButtonComponent,
  FormFieldComponent,
  SelectInputComponent,
  SelectOption,
} from '@shared/ui';
import { TextInputComponent } from '@shared/ui/form/text-input.component';

@Component({
  selector: 'app-dataset-metadata-editor',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ButtonComponent,
    TextInputComponent,
    SelectInputComponent,
    FormFieldComponent,
  ],
  templateUrl: './dataset-metadata-editor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetMetadataEditorComponent {
  readonly datasetId = input.required<string>();
  readonly readOnly = input(false);

  readonly metadataSaved = output<void>();
  readonly dirtyChange = output<boolean>();

  private readonly workflow = inject(AdminDatasetWorkflowService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formSection =
    viewChild<ElementRef<HTMLElement>>('formSection');

  protected readonly loading = signal(false);
  protected readonly hasLoaded = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saveMessage = signal('');
  protected readonly saveError = signal(false);
  protected readonly publisher = signal('');

  protected readonly frequencyOptions: SelectOption[] = [...FREQUENCY_OPTIONS];
  protected readonly yearOptions: SelectOption[] = [...YEAR_OPTIONS];

  protected readonly form = this.fb.nonNullable.group({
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
    region: ['', Validators.required],
    year: this.fb.nonNullable.control(String(new Date().getFullYear()), [
      Validators.required,
    ]),
    unit: ['', Validators.maxLength(40)],
  });

  private metadataId: string | null = null;

  private readonly frequencyValue = toSignal(
    this.form.controls.frequency.valueChanges,
    { initialValue: this.form.controls.frequency.value },
  );

  protected readonly frequencyLabel = computed(
    () =>
      this.frequencyOptions.find(
        (option) => option.value === this.frequencyValue(),
      )?.label ?? this.frequencyValue(),
  );

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  protected readonly readOnlyFields = computed(() => {
    this.formValue();
    const raw = this.form.getRawValue();
    return [
      { label: 'Frequency', value: this.frequencyLabel() },
      { label: 'License', value: raw.license },
      { label: 'Region', value: raw.region },
      { label: 'Year', value: raw.year },
      { label: 'Unit', value: raw.unit },
      { label: 'Publisher', value: this.publisher() },
    ];
  });

  constructor() {
    effect(() => {
      const id = this.datasetId();
      if (id) {
        this.reloadForId(id);
      } else {
        this.resetForm();
      }
    });

    effect(() => {
      if (this.readOnly()) {
        this.form.disable({ emitEvent: false });
      } else {
        this.form.enable({ emitEvent: false });
      }
    });

    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.clearApiFieldErrors();
        this.dirtyChange.emit(this.form.dirty);
        this.saveMessage.set('');
        this.saveError.set(false);
      });
  }

  isDirty(): boolean {
    return this.form.dirty;
  }

  scrollIntoView(): void {
    this.formSection()?.nativeElement.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  discardChanges(): void {
    this.saveMessage.set('');
    this.saveError.set(false);
    this.reloadForId(this.datasetId());
  }

  protected saveMetadata(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.saveError.set(true);
      this.saveMessage.set('Fix the highlighted fields before saving.');
      return;
    }

    const raw = this.form.getRawValue();
    const payload: AdminDatasetMetadataForm = {
      title: raw.title,
      description: raw.description,
      license: raw.license,
      frequency: raw.frequency,
      region: raw.region,
      year: raw.year === '' ? null : Number(raw.year),
      unit: raw.unit,
    };

    this.saving.set(true);
    this.saveMessage.set('');
    this.saveError.set(false);

    this.workflow
      .saveMetadata(this.datasetId(), this.metadataId, payload)
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (metadata) => {
          const message = 'Metadata saved successfully.';
          this.saveError.set(false);
          this.saveMessage.set(message);
          this.toast.success(message);
          this.loadForm(metadata);
          this.metadataSaved.emit();
        },
        error: (error: unknown) => {
          this.saveError.set(true);
          const fieldErrors = fieldErrorsFromApi(error);
          if (Object.keys(fieldErrors).length > 0) {
            this.applyApiFieldErrors(fieldErrors);
            this.saveMessage.set('Fix the highlighted fields before saving.');
            return;
          }
          const message = this.resolveErrorMessage(error);
          this.saveMessage.set(message);
          this.toast.error(message);
        },
      });
  }

  protected controlError(controlName: keyof typeof this.form.controls): string {
    const control = this.form.controls[controlName];
    if (!control.touched) {
      return '';
    }
    if (control.hasError('api')) {
      return control.getError('api') as string;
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

  private reloadForId(id: string): void {
    this.loading.set(true);
    this.loadError.set('');
    this.workflow
      .getMetadata(id)
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (metadata) => this.loadForm(metadata),
        error: () => {
          this.resetForm();
          this.loadError.set('Could not load metadata for this dataset.');
        },
      });
  }

  private loadForm(metadata: AdminDatasetMetadata): void {
    this.hasLoaded.set(true);
    this.metadataId = metadata.metadataId;
    this.publisher.set(metadata.publisher);
    this.form.setValue({
      title: metadata.title,
      description: metadata.description,
      license: metadata.license,
      frequency: metadata.frequency,
      region: metadata.region,
      year:
        metadata.year === null
          ? String(new Date().getFullYear())
          : String(metadata.year),
      unit: metadata.unit,
    });
    this.form.markAsPristine();
    this.dirtyChange.emit(false);
  }

  private resetForm(): void {
    this.metadataId = null;
    this.hasLoaded.set(false);
    this.form.reset();
    this.loadError.set('');
    this.dirtyChange.emit(false);
  }

  private applyApiFieldErrors(errors: Record<string, string>): void {
    for (const [fieldName, message] of Object.entries(errors)) {
      const control = this.form.get(fieldName);
      if (!control) {
        continue;
      }
      const existing = control.errors;
      control.setErrors(
        existing ? { ...existing, api: message } : { api: message },
      );
      control.markAsTouched();
    }
  }

  private clearApiFieldErrors(): void {
    for (const control of Object.values(this.form.controls)) {
      const errors = control.errors;
      if (!errors?.['api']) {
        continue;
      }
      const rest = { ...errors };
      delete rest['api'];
      control.setErrors(Object.keys(rest).length > 0 ? rest : null);
    }
  }

  private resolveErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return 'Failed to save metadata.';
  }
}
