import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  Dataset,
  DatasetFormat,
} from '@app/features/datasets/models/dataset.model';
import { DatasetDownloadMenuComponent } from '@app/features/datasets/components/dataset-download-menu.component';
import { DatasetDownloadService } from '@app/features/datasets/services/dataset-download.service';

const dataset: Dataset = {
  id: 'pop-1',
  title: 'Population',
  description: 'Counts',
  topicSlug: 'population',
  topicName: 'Population',
  format: 'CSV',
  frequency: 'Annual',
  region: 'National',
  keywords: [],
  publisher: 'NBS',
  updatedAt: '2022-01-01',
  recordCount: 1,
  license: 'Open',
  primaryFileId: 'file-1',
};

const supportedFormats: { format: DatasetFormat; label: string }[] = [
  { format: 'CSV', label: 'CSV' },
  { format: 'JSON', label: 'JSON' },
  { format: 'XLS', label: 'Excel' },
  { format: 'XLSX', label: 'Excel' },
  { format: 'PDF', label: 'PDF report' },
  { format: 'SDMX', label: 'SDMX' },
];

describe('DatasetDownloadMenuComponent', () => {
  let fixture: ComponentFixture<DatasetDownloadMenuComponent>;
  let downloadPrimaryFile: jasmine.Spy;

  beforeEach(() => {
    downloadPrimaryFile = jasmine
      .createSpy('downloadPrimaryFile')
      .and.returnValue(of(undefined));
    TestBed.configureTestingModule({
      imports: [DatasetDownloadMenuComponent],
      providers: [
        {
          provide: DatasetDownloadService,
          useValue: { downloadPrimaryFile },
        },
      ],
    });
    fixture = TestBed.createComponent(DatasetDownloadMenuComponent);
  });

  for (const { format, label } of supportedFormats) {
    it(`maps ${format} to the ${label} download`, () => {
      const current = { ...dataset, format };
      fixture.componentRef.setInput('dataset', current);
      fixture.detectChanges();
      openMenu();

      const labels = menuLabels();
      expect(labels).toHaveSize(1);
      expect(labels[0]).toContain(label);
      expect(labels[0]).toContain('Download the published dataset file');
      expect(labels[0]).not.toContain('Primary file');
      expect(fixture.nativeElement.textContent).not.toContain('Dodoma');

      clickItem(label);

      expect(downloadPrimaryFile).toHaveBeenCalledOnceWith(current);
      expect(fixture.nativeElement.textContent).toContain(
        `Download started (${format}).`,
      );
    });
  }

  it('downloads a generic XML file through the primary file action', () => {
    const current = { ...dataset, format: 'XML' as const };
    fixture.componentRef.setInput('dataset', current);
    fixture.detectChanges();
    openMenu();

    const labels = menuLabels();
    expect(labels).toEqual(['Primary file Download XML file']);
    clickItem('Primary file');

    expect(downloadPrimaryFile).toHaveBeenCalledOnceWith(current);
  });

  for (const format of ['TSV', 'TXT', 'ZIP', null] as const) {
    it(`does not offer an export format for ${format ?? 'an unknown format'}`, () => {
      fixture.componentRef.setInput('dataset', { ...dataset, format });
      fixture.detectChanges();
      openMenu();

      const labels = menuLabels();
      expect(labels.some((text) => text.startsWith('Primary file'))).toBeTrue();
      for (const exportLabel of [
        'CSV',
        'Excel',
        'JSON',
        'SDMX',
        'PDF report',
      ]) {
        expect(labels.some((text) => text.startsWith(exportLabel))).toBeFalse();
      }
    });
  }

  function openMenu(): void {
    fixture.nativeElement.querySelector('button')?.click();
    fixture.detectChanges();
  }

  function menuLabels(): string[] {
    return [...fixture.nativeElement.querySelectorAll('[role="menuitem"]')].map(
      (element: HTMLElement) =>
        (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );
  }

  function clickItem(label: string): void {
    const item = [
      ...fixture.nativeElement.querySelectorAll('[role="menuitem"]'),
    ].find((element: HTMLElement) =>
      (element.textContent ?? '').includes(label),
    );
    item?.click();
    fixture.detectChanges();
  }
});
