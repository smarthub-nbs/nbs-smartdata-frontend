import {
  REGION_ALIASES,
  TOKEN_FORMS,
  TOPIC_KEYWORDS,
} from '@app/features/search/search-query.dictionary';

export interface ParsedQuery {
  tokens: string[];
  regions: string[];
  topics: string[];
  years: number[];
}

export function searchTokenForms(token: string): string[] {
  return [token, ...(TOKEN_FORMS[token] ?? [])];
}

export function parseSearchQuery(query: string): ParsedQuery {
  const normalized = query.toLowerCase();
  const tokens = normalized.split(/[\s,.;:!?]+/).filter(Boolean);

  const regions = new Set<string>();
  for (const [alias, region] of Object.entries(REGION_ALIASES).sort(
    ([left], [right]) => right.length - left.length,
  )) {
    if (
      new RegExp(`(?:^|\\s)${escapeRegExp(alias)}(?:$|\\s)`).test(normalized)
    ) {
      regions.add(region);
    }
  }

  const topics = new Set<string>();
  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    if (keywords.some((keyword) => normalized.includes(keyword))) {
      topics.add(topic);
    }
  }

  const years: number[] = [];
  const rangeMatch = /(\d{4})\s*[-–]\s*(\d{4})/.exec(normalized);
  if (rangeMatch) {
    years.push(Number(rangeMatch[1]), Number(rangeMatch[2]));
  } else {
    const yearPattern = /\b(?:19|20)\d{2}\b/g;
    let yearMatch = yearPattern.exec(normalized);
    while (yearMatch) {
      years.push(Number(yearMatch[0]));
      yearMatch = yearPattern.exec(normalized);
    }
  }

  if (regions.has('Tanga City Council')) {
    regions.delete('Tanga');
  }

  return { tokens, regions: [...regions], topics: [...topics], years };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
