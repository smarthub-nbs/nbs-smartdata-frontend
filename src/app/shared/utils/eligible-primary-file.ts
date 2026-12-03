export interface SelectableDatasetFile {
  id: string;
  is_primary: boolean;
  is_safe?: boolean;
}

/** A file marked `is_safe: false` is never eligible. An omitted flag stays eligible. */
export function eligiblePrimaryFile<T extends SelectableDatasetFile>(
  files: readonly T[] | undefined,
): T | null {
  const safe = (files ?? []).filter((file) => file.is_safe !== false);
  if (safe.length === 0) {
    return null;
  }
  return safe.find((file) => file.is_primary) ?? safe[0];
}
