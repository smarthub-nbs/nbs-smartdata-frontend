export interface SelectableDatasetFile {
  id: string;
  is_primary: boolean;
  is_safe?: boolean;
  validation_status?: string;
}

/** Eligible only when the file is explicitly safe and validated. */
export function eligiblePrimaryFile<T extends SelectableDatasetFile>(
  files: readonly T[] | undefined,
): T | null {
  const eligible = (files ?? []).filter(
    (file) => file.is_safe === true && file.validation_status === 'validated',
  );
  if (eligible.length === 0) {
    return null;
  }
  return eligible.find((file) => file.is_primary) ?? eligible[0];
}
