import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dataset } from '@app/features/datasets/models/dataset.model';
import { DatasetMetadataPanelComponent } from '@app/features/datasets/components/dataset-metadata-panel.component';

const dataset: Dataset = {
  id: 'pop-1',
  title: 'Population',
  description: 'Census counts.',
  topicSlug: 'population',
  topicName: 'Population',
  format: 'CSV',
  frequency: 'Annual',
  region: 'National',
  keywords: [],
  publisher: 'NBS',
  updatedAt: '2022-10-01',
  recordCount: 12,
  license: 'Open',
  year: 2022,
  unit: 'persons',
  revision: 'final',
};

describe('DatasetMetadataPanelComponent', () => {
  let fixture: ComponentFixture<DatasetMetadataPanelComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DatasetMetadataPanelComponent],
    });
    fixture = TestBed.createComponent(DatasetMetadataPanelComponent);
  });

  it('shows the stored unit, revision and publication date', () => {
    fixture.componentRef.setInput('dataset', dataset);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Unit');
    expect(text).toContain('persons');
    expect(text).toContain('Revision');
    expect(text).toContain('Final');
    expect(text).toContain('Published');
    expect(text).toContain('Licence');
    expect(text).not.toContain('License');
    expect(text).not.toContain('Last updated');
  });

  it('omits a blank unit and revision', () => {
    fixture.componentRef.setInput('dataset', {
      ...dataset,
      unit: '  ',
      revision: '',
      updatedAt: null,
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('Unit');
    expect(text).not.toContain('Revision');
    expect(text).not.toContain('Published');
    expect(text).not.toContain('Version history');
    expect(text).not.toContain('File size');
  });

  it('shows the file name and size returned with the dataset', () => {
    fixture.componentRef.setInput('dataset', {
      ...dataset,
      fileName: 'census.csv',
      fileSize: 2048,
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('census.csv');
    expect(text).toContain('File size');
    expect(text).toContain('2.0 KB');
  });

  it('shows version notes returned with the dataset', () => {
    fixture.componentRef.setInput('dataset', {
      ...dataset,
      versions: [
        { version: '1', note: 'Initial release' },
        { version: '2', note: 'Corrected regional totals' },
      ],
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Version history');
    expect(text).toContain('Version 1');
    expect(text).toContain('Initial release');
    expect(text).toContain('Corrected regional totals');
  });
});
