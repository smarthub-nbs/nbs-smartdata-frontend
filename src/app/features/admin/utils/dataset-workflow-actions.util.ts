import {
  AdminDatasetRecord,
  DatasetWorkflowStatus,
} from '@app/features/admin/models/admin-dataset.model';

export interface WorkflowEditContext {
  status: DatasetWorkflowStatus;
  editMode: boolean;
  canReview: boolean;
  canPublish: boolean;
  hasFile: boolean;
}

export function workflowIsFinalized(status: DatasetWorkflowStatus): boolean {
  return status === 'approved' || status === 'published';
}

export function workflowContentEditable(context: WorkflowEditContext): boolean {
  if (context.status === 'draft' || context.status === 'rejected') {
    return true;
  }
  if (workflowIsFinalized(context.status)) {
    return (
      context.editMode && (context.canReview || context.canPublish)
    );
  }
  return context.canReview;
}

export function workflowIsFinalizedReadOnly(
  context: WorkflowEditContext,
): boolean {
  return workflowIsFinalized(context.status) && !context.editMode;
}

export function workflowCanEditFinalized(
  context: WorkflowEditContext,
): boolean {
  return (
    workflowIsFinalizedReadOnly(context) &&
    (context.canReview || context.canPublish)
  );
}

export function workflowShowResourceManager(
  context: WorkflowEditContext,
): boolean {
  if (!context.canReview) {
    return false;
  }
  return !workflowIsFinalizedReadOnly(context);
}

export function workflowShowFilesSection(
  context: WorkflowEditContext,
): boolean {
  return (
    workflowShowResourceManager(context) ||
    (workflowContentEditable(context) && !context.hasFile)
  );
}

export function workflowSectionNav(
  showFiles: boolean,
): { key: string; label: string }[] {
  const items = [
    { key: 'overview', label: 'Overview' },
    { key: 'tags', label: 'Tags' },
    { key: 'metadata', label: 'Details' },
  ];
  if (showFiles) {
    items.push({ key: 'files', label: 'Files' });
  }
  items.push({ key: 'activity', label: 'Activity' });
  return items;
}

export function workflowShowsRequirements(
  record: AdminDatasetRecord,
): boolean {
  return (
    (record.status === 'draft' || record.status === 'rejected') &&
    !canSubmitDataset(record)
  );
}

export function canReviewWorkflowRecord(
  status: DatasetWorkflowStatus,
  canReview: boolean,
): boolean {
  return status === 'in_review' && canReview;
}

export function canPublishWorkflowRecord(
  status: DatasetWorkflowStatus,
  canPublish: boolean,
): boolean {
  return status === 'approved' && canPublish;
}

export function canUnpublishWorkflowRecord(
  status: DatasetWorkflowStatus,
  canPublish: boolean,
): boolean {
  return status === 'published' && canPublish;
}

export function workflowSubmitBlockedReason(
  record: AdminDatasetRecord,
): string {
  if (record.status !== 'draft' && record.status !== 'rejected') {
    return '';
  }
  if (canSubmitDataset(record)) {
    return '';
  }
  const missing = missingDatasetRequirements(record);
  if (missing.length > 0) {
    return `Missing: ${missing.join(', ')}`;
  }
  return '';
}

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
