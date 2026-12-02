import { AdminDatasetRecord } from '@app/features/admin/models/admin-dataset.model';
import {
  canSubmitDataset,
  missingDatasetRequirements,
  workflowNextAction,
} from '@app/features/admin/utils/dataset-workflow-actions.util';

const record = {
  status: 'draft',
  hasMetadata: false,
  hasFile: true,
  hasTag: false,
} as AdminDatasetRecord;

describe('dataset workflow actions', () => {
  it('lists the requirements that still block submit', () => {
    expect(canSubmitDataset(record)).toBeFalse();
    expect(missingDatasetRequirements(record)).toEqual(['metadata', 'tag']);
    expect(workflowNextAction(record, false, false)).toBe(
      'Complete metadata, tag before submitting.',
    );
  });

  it('tells a reviewer what to do with a dataset in review', () => {
    expect(
      workflowNextAction(
        { ...record, status: 'in_review' } as AdminDatasetRecord,
        true,
        false,
      ),
    ).toBe('Review this dataset and approve or reject it.');
  });
});
