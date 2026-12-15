import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  CreateDraftPayload,
  DatasetCreateDraftComponent,
} from '@app/features/admin/components/dataset-create-draft.component';
import { DATASET_MAX_UPLOAD_BYTES } from '@app/features/admin/utils/dataset-upload.util';

interface DraftFormHarness {
  form: {
    setValue(value: {
      categoryId: string;
      title: string;
      description: string;
      license: string;
      frequency: string;
      region: string;
      year: string;
      tagName: string;
    }): void;
  };
  submit(): void;
  reset(): void;
}

function uploadFile(name: string, type: string, size = 12): File {
  const file = new File(['sample'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function chooseFile(input: HTMLInputElement, file: File): void {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event('change'));
}

describe('DatasetCreateDraftComponent file validation', () => {
  let fixture: ComponentFixture<DatasetCreateDraftComponent>;
  let harness: DraftFormHarness;
  let emitted: CreateDraftPayload[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DatasetCreateDraftComponent],
    });
    fixture = TestBed.createComponent(DatasetCreateDraftComponent);
    fixture.componentRef.setInput('categories', [
      { id: 'cat-1', name: 'Population', slug: 'population' },
    ]);
    fixture.componentRef.setInput('presentation', 'modal');
    fixture.detectChanges();
    harness = fixture.componentInstance as unknown as DraftFormHarness;
    emitted = [];
    fixture.componentInstance.draftCreate.subscribe((payload) => {
      emitted.push(payload);
    });
    harness.form.setValue({
      categoryId: 'cat-1',
      title: 'Population',
      description: 'Counts',
      license: 'Open',
      frequency: 'annual',
      region: 'National',
      year: '2024',
      tagName: 'census',
    });
  });

  function fileInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
  }

  it('does not submit an unsupported file', () => {
    const input = fileInput();
    chooseFile(input, uploadFile('notes.exe', ''));
    fixture.detectChanges();

    harness.submit();

    expect(emitted).toEqual([]);
    expect(input.value).toBe('');
    expect(fixture.nativeElement.textContent).toContain(
      'Unsupported file type',
    );
  });

  it('accepts the same invalid file again after the input is cleared', () => {
    const input = fileInput();
    const invalid = uploadFile('notes.exe', '');
    chooseFile(input, invalid);
    fixture.detectChanges();
    expect(input.value).toBe('');
    expect(fixture.nativeElement.textContent).toContain(
      'Unsupported file type',
    );

    chooseFile(input, invalid);
    fixture.detectChanges();

    expect(input.value).toBe('');
    expect(fixture.nativeElement.textContent).toContain(
      'Unsupported file type',
    );
    harness.submit();
    expect(emitted).toEqual([]);
  });

  it('does not submit a file over the size limit', () => {
    chooseFile(
      fileInput(),
      uploadFile('series.csv', 'text/csv', DATASET_MAX_UPLOAD_BYTES + 1),
    );
    fixture.detectChanges();

    harness.submit();

    expect(emitted).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain(
      'File exceeds the 50 MB limit.',
    );
  });

  it('clears the error when a valid file replaces an invalid one', () => {
    const input = fileInput();
    chooseFile(input, uploadFile('notes.exe', ''));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Unsupported file type',
    );

    chooseFile(input, uploadFile('series.csv', ''));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain(
      'Unsupported file type',
    );
    harness.submit();
    expect(emitted[0]?.file?.name).toBe('series.csv');
  });

  it('clears the selected file and error when the form resets', () => {
    const input = fileInput();
    chooseFile(input, uploadFile('notes.exe', ''));
    fixture.detectChanges();

    harness.reset();
    fixture.detectChanges();

    expect(input.value).toBe('');
    expect(fixture.nativeElement.textContent).not.toContain(
      'Unsupported file type',
    );
    harness.form.setValue({
      categoryId: 'cat-1',
      title: 'Population',
      description: 'Counts',
      license: 'Open',
      frequency: 'annual',
      region: 'National',
      year: '2024',
      tagName: 'census',
    });
    harness.submit();
    expect(emitted[0]?.file).toBeNull();
  });
});
