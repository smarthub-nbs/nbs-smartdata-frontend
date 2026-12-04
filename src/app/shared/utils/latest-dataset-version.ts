export interface VersionedRecord {
  version_number: number | string;
}

export function finiteVersion(
  value: number | string | null | undefined,
): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** Highest finite version number. A non-numeric version never outranks one. */
export function latestDatasetVersion<T extends VersionedRecord>(
  versions: readonly T[] | undefined,
): T | null {
  const records = versions ?? [];
  let best: T | null = null;
  let bestRank = Number.NEGATIVE_INFINITY;
  let foundRank = false;

  for (const version of records) {
    const rank = finiteVersion(version.version_number);
    if (rank === null) {
      continue;
    }
    foundRank = true;
    if (rank >= bestRank) {
      best = version;
      bestRank = rank;
    }
  }

  if (foundRank) {
    return best;
  }
  return records.at(-1) ?? null;
}
