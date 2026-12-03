import { AdminDatasetRecord } from '@app/features/admin/models/admin-dataset.model';
import {
  canSubmitDataset,
  missingDatasetRequirements,
  workflowCanEditFinalized,
  workflowContentEditable,
  workflowSectionNav,
  workflowShowFilesSection,
  workflowShowsRequirements,
  workflowSubmitBlockedReason,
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
    expect(workflowShowsRequirements(record)).toBeTrue();
    expect(workflowSubmitBlockedReason(record)).toBe('Missing: metadata, tag');
  });

  it('keeps a published dataset read-only until a reviewer starts editing', () => {
    const published = {
      status: 'published' as const,
      editMode: false,
      canReview: true,
      canPublish: true,
      hasFile: true,
    };
    expect(workflowContentEditable(published)).toBeFalse();
    expect(workflowShowFilesSection(published)).toBeFalse();
    expect(workflowCanEditFinalized(published)).toBeTrue();

    const editing = { ...published, editMode: true };
    expect(workflowContentEditable(editing)).toBeTrue();
    expect(workflowSectionNav(true).map((item) => item.key)).toContain('files');
  });

  it('names the public catalogue when a dataset is published', () => {
    expect(
      workflowNextAction(
        { ...record, status: 'published' } as AdminDatasetRecord,
        true,
        true,
      ),
    ).toBe('Published and visible in the catalogue.');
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
