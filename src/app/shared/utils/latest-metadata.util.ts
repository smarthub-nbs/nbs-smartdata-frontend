export interface MetadataRecord {
  title?: string | null;
  description?: string | null;
}

/**
 * Last record that has a title or description.
 * List payloads do not include a metadata timestamp, so order is the only signal.
 */
export function latestPopulatedMetadata<T extends MetadataRecord>(
  records: readonly T[] | undefined,
): T | undefined {
  if (!records?.length) {
    return undefined;
  }

  const withContent = records.filter(
    (record) => record.title?.trim() || record.description?.trim(),
  );
  const pool = withContent.length > 0 ? withContent : records;
  return pool.at(-1);
}
