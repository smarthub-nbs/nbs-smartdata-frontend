import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Dataset } from '@app/features/datasets/models/dataset.model';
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
    fixture.componentRef.setInput('dataset', dataset);
    fixture.detectChanges();
  });

  it('downloads the published file for the dataset format', () => {
    fixture.nativeElement.querySelector('button')?.click();
    fixture.detectChanges();

    const item = [
      ...fixture.nativeElement.querySelectorAll('[role="menuitem"]'),
    ].find((element: HTMLElement) => element.textContent?.includes('CSV'));
    item?.click();

    expect(downloadPrimaryFile).toHaveBeenCalledOnceWith(dataset);
    expect(fixture.nativeElement.textContent).not.toContain('Dodoma');
  });
});
