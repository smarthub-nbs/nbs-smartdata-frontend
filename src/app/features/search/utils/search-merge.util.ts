import { Dataset } from '@app/features/datasets';

export function mergeSearchDatasets(
  catalog: Dataset[],
  external: Dataset[],
): Dataset[] {
  const catalogByKey = new Map<string, Dataset>();
  for (const dataset of catalog) {
    const key = indicatorYearKey(dataset.title);
    if (key && !catalogByKey.has(key)) {
      catalogByKey.set(key, dataset);
    }
  }

  const resolvedExternal = external.map((dataset) => {
    const match = catalogByKey.get(indicatorYearKey(dataset.title) ?? '');
    if (!match) {
      return dataset;
    }
    return {
      ...match,
      dataSummary: dataset.dataSummary ?? match.dataSummary,
      figures: dataset.figures ?? match.figures,
    };
  });

  return [
    ...new Map(
      [...catalog, ...resolvedExternal].map((dataset) => [dataset.id, dataset]),
    ).values(),
  ];
}

function indicatorYearKey(title: string): string | null {
  const year = title.match(/(?:19|20)\d{2}/)?.[0];
  if (!year) {
    return null;
  }

  const indicator = title
    .replace(/\s*\((?:19|20)\d{2}\)\s*$/, '')
    .replace(/\s*[—–-]\s*(?:19|20)\d{2}\s*$/, '')
    .replace(/\s+(?:19|20)\d{2}\s*$/, '')
    .replace(/\s+in\s+.+$/i, '')
    .replace(/[—–-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  return indicator ? `${indicator}|${year}` : null;
}
