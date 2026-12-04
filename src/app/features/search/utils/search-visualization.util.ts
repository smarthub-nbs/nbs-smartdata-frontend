import { CitedFigure } from '@app/features/datasets';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import { citationContext } from '@app/features/search/utils/cited-figure.util';

export interface SearchVisualizationPoint {
  label: string;
  value: number;
  context: string;
  sourceUrl: string;
  indicator: string;
  unit: string;
  period: string;
  area: string;
}

export interface SearchChartSeries {
  indicator: string;
  unit: string;
  period: string;
  points: SearchVisualizationPoint[];
}

const POINT_LIMIT = 8;

/** Cards can list cited figures. A chart needs one shared indicator, unit, and period. */
export function searchVisualizationPoints(
  results: SmartSearchResult[],
): SearchVisualizationPoint[] {
  const points: SearchVisualizationPoint[] = [];
  for (const result of results) {
    const unit = result.dataset.unit?.trim() ?? '';
    for (const figure of result.dataset.figures ?? []) {
      points.push(toPoint(figure, unit));
      if (points.length >= POINT_LIMIT) {
        return points;
      }
    }
  }
  return points;
}

/** The largest set of figures that can be read as one comparison. */
export function searchChartSeries(
  points: readonly SearchVisualizationPoint[],
): SearchChartSeries | null {
  const groups = new Map<string, SearchVisualizationPoint[]>();
  for (const point of points) {
    if (!point.unit) {
      continue;
    }
    const key = `${point.indicator}\u0000${point.unit}\u0000${point.period}`;
    const group = groups.get(key);
    if (group) {
      group.push(point);
      continue;
    }
    groups.set(key, [point]);
  }

  let best: SearchVisualizationPoint[] | null = null;
  for (const group of groups.values()) {
    if (group.length < 2) {
      continue;
    }
    if (!best || group.length > best.length) {
      best = group;
    }
  }
  if (!best) {
    return null;
  }
  const [first] = best;
  return {
    indicator: first.indicator,
    unit: first.unit,
    period: first.period,
    points: best,
  };
}

function toPoint(figure: CitedFigure, unit: string): SearchVisualizationPoint {
  return {
    label: figure.indicator,
    value: figure.value,
    context: citationContext(figure),
    sourceUrl: figure.sourceUrl,
    indicator: figure.indicator,
    unit,
    period: figure.period,
    area: figure.area,
  };
}
