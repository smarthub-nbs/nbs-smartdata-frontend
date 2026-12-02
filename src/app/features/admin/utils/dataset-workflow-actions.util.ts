import { AdminDatasetRecord } from '@app/features/admin/models/admin-dataset.model';

export function canSubmitDataset(record: AdminDatasetRecord): boolean {
  return (
    (record.status === 'draft' || record.status === 'rejected') &&
    record.hasMetadata &&
    record.hasFile &&
    record.hasTag
  );
}

export function missingDatasetRequirements(
  record: AdminDatasetRecord,
): string[] {
  const missing: string[] = [];
  if (!record.hasMetadata) {
    missing.push('metadata');
  }
  if (!record.hasTag) {
    missing.push('tag');
  }
  if (!record.hasFile) {
    missing.push('primary file');
  }
  return missing;
}

export function workflowNextAction(
  record: AdminDatasetRecord,
  canReview: boolean,
  canPublish: boolean,
): string {
  switch (record.status) {
    case 'draft':
    case 'rejected': {
      if (canSubmitDataset(record)) {
        return 'Ready to submit for review.';
      }
      const missing = missingDatasetRequirements(record);
      return missing.length > 0
        ? `Complete ${missing.join(', ')} before submitting.`
        : 'Complete all requirements before submitting.';
    }
    case 'in_review':
      return canReview
        ? 'Review this dataset and approve or reject it.'
        : 'Waiting for an admin to review this dataset.';
    case 'approved':
      return canPublish
        ? 'Publish to make this dataset visible in Discovery.'
        : 'Waiting for an admin to publish this dataset.';
    case 'published':
      return 'Published and visible in Discovery.';
    default:
      return '';
  }
}
