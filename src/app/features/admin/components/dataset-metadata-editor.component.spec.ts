import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DatasetMetadataEditorComponent } from '@app/features/admin/components/dataset-metadata-editor.component';
import { AdminDatasetMetadata } from '@app/features/admin/models/admin-dataset.model';
import { AdminDatasetWorkflowService } from '@app/features/admin/services/admin-dataset-workflow.service';

const metadata: AdminDatasetMetadata = {
  metadataId: 'meta-1',
  title: 'Population',
  description: 'Census population',
  license: 'Open',
  frequency: 'annual',
  region: 'Tanzania',
  year: 2022,
  unit: '',
  publisher: 'NBS',
};

describe('DatasetMetadataEditorComponent unit', () => {
  let editor: DatasetMetadataEditorComponent;
  let workflow: jasmine.SpyObj<
    Pick<AdminDatasetWorkflowService, 'getMetadata' | 'saveMetadata'>
  >;

  beforeEach(() => {
    workflow = jasmine.createSpyObj('AdminDatasetWorkflowService', [
      'getMetadata',
      'saveMetadata',
    ]);
    workflow.getMetadata.and.returnValue(of(metadata));
    workflow.saveMetadata.and.returnValue(of({ ...metadata, unit: 'persons' }));

    TestBed.configureTestingModule({
      providers: [{ provide: AdminDatasetWorkflowService, useValue: workflow }],
    });

    const fixture = TestBed.createComponent(DatasetMetadataEditorComponent);
    fixture.componentRef.setInput('datasetId', 'ds-1');
    fixture.detectChanges();
    editor = fixture.componentInstance;
  });

  function unit() {
    return editor['form'].controls.unit;
  }

  it('saves a draft when the unit is still blank', () => {
    expect(unit().valid).toBeTrue();
    editor['saveMetadata']();
    expect(workflow.saveMetadata).toHaveBeenCalled();
    const payload = workflow.saveMetadata.calls.mostRecent().args[2];
    expect(payload.unit).toBe('');
  });

  it('blocks a unit longer than the backend field and still allows forty characters', () => {
    unit().setValue('p'.repeat(40));
    expect(unit().valid).toBeTrue();

    unit().setValue('p'.repeat(41));
    expect(unit().hasError('maxlength')).toBeTrue();
    editor['saveMetadata']();
    expect(workflow.saveMetadata).not.toHaveBeenCalled();
  });
});
