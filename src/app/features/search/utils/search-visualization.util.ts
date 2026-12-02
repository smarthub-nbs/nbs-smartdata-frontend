import { Dataset } from '@app/features/datasets';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';

export interface SearchVisualizationPoint {
  label: string;
  value: number;
  context: string;
}

const POINT_LIMIT = 8;

/** Pulls labelled figures out of search-result summaries. */
export function searchVisualizationPoints(
  results: SmartSearchResult[],
): SearchVisualizationPoint[] {
  const points: SearchVisualizationPoint[] = [];
  for (const result of results) {
    const summary = result.dataset.dataSummary ?? '';
    const facts = summary
      .split(';')
      .map((fact) => fact.trim())
      .filter(Boolean);
    const candidates = facts.length ? facts : [summary];
    for (const fact of candidates) {
      const point = pointFromFact(fact, result.dataset);
      if (!point) {
        continue;
      }
      points.push(point);
      if (points.length >= POINT_LIMIT) {
        return points;
      }
    }
  }
  return points;
}

function pointFromFact(
  fact: string,
  dataset: Dataset,
): SearchVisualizationPoint | null {
  const match = /(?:was|is|:|value\s+of)\s*(-?[\d,]+(?:\.\d+)?)/i.exec(fact);
  const value = match
    ? Number(match[1].replace(/,/g, ''))
    : dataset.recordCount;
  if (!Number.isFinite(value)) {
    return null;
  }
  const area = /\bin\s+(.+?)(?:\s+was\s|\s+is\s|$)/i.exec(fact)?.[1];
  const year = fact.match(/\b(?:19|20)\d{2}\b/)?.[0];
  const title = dataset.title.replace(/\s+/g, ' ').trim();
  const subgroup = title.match(/\(([^)]+)\)/)?.[1];
  const indicator = title.replace(/\s*\([^)]*\)/, '').trim();
  const factLabel = fact.match(/^(.+?)\s+in\s+/i)?.[1]?.trim();
  return {
    label: factLabel || indicator || dataset.title,
    value,
    context:
      [area, subgroup, year].filter(Boolean).join(' · ') || 'NBS/TISP record',
  };
}
