import { CitedFigure } from '@app/features/datasets';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import { citationContext } from '@app/features/search/utils/cited-figure.util';

export interface SearchVisualizationPoint {
  label: string;
  value: number;
  context: string;
  sourceUrl: string;
}

const POINT_LIMIT = 8;

/** Charts only figures carried on the row. Sentences and file counts are not values. */
export function searchVisualizationPoints(
  results: SmartSearchResult[],
): SearchVisualizationPoint[] {
  const points: SearchVisualizationPoint[] = [];
  for (const figure of citedFigures(results)) {
    points.push({
      label: figure.indicator,
      value: figure.value,
      context: citationContext(figure),
      sourceUrl: figure.sourceUrl,
    });
    if (points.length >= POINT_LIMIT) {
      return points;
    }
  }
  return points;
}

export function citedFigurePeriods(results: SmartSearchResult[]): string[] {
  return citedFigures(results).map((figure) => figure.period);
}

function citedFigures(results: SmartSearchResult[]): CitedFigure[] {
  return results.flatMap((result) => result.dataset.figures ?? []);
}
