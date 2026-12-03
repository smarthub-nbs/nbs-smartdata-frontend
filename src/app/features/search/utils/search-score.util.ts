import { Dataset } from '@app/features/datasets';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import {
  ParsedQuery,
  searchTokenForms,
} from '@app/features/search/search-query.parser';

export function scoreSearchDataset(
  dataset: Dataset,
  parsed: ParsedQuery,
  normalizedQuery: string,
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  const haystack = [
    dataset.title,
    dataset.description,
    dataset.topicName,
    dataset.region,
    ...dataset.keywords,
  ]
    .join(' ')
    .toLowerCase();

  for (const token of parsed.tokens) {
    if (token.length < 3) {
      continue;
    }
    if (searchTokenForms(token).some((form) => haystack.includes(form))) {
      score += 12;
    }
  }

  if (normalizedQuery.length > 10 && haystack.includes(normalizedQuery)) {
    score += 35;
    reasons.push('Phrase match');
  }

  if (parsed.regions.includes(dataset.region)) {
    score += 28;
    reasons.push(`Region: ${dataset.region}`);
  }

  if (parsed.regions.length > 0) {
    const regionMatch = parsed.regions.some((region) =>
      haystack.includes(region.toLowerCase()),
    );
    if (!regionMatch && dataset.region !== 'National') {
      score -= 80;
    }
  }

  if (parsed.topics.includes(dataset.topicSlug)) {
    score += 32;
    reasons.push(`Topic: ${dataset.topicName}`);
  }

  if (isHubDatasetId(dataset.id)) {
    score += 24;
  }

  for (const keyword of dataset.keywords) {
    if (normalizedQuery.includes(keyword.toLowerCase())) {
      score += 18;
      reasons.push(`Tag: ${keyword}`);
      break;
    }
  }

  if (parsed.years.length > 0) {
    const yearText = dataset.title + dataset.description;
    if (parsed.years.some((year) => yearText.includes(String(year)))) {
      score += 15;
      reasons.push('Time period');
    }
  }

  return { score, reasons: [...new Set(reasons)].slice(0, 3) };
}

function isHubDatasetId(id: string): boolean {
  return !id.startsWith('tisp-') && !id.startsWith('external-tisp-');
}

export function rankSearchResults(
  datasets: Dataset[],
  parsed: ParsedQuery,
  rawQuery: string,
): SmartSearchResult[] {
  const normalizedQuery = rawQuery.toLowerCase();

  return datasets
    .map((dataset) => {
      const { score, reasons } = scoreSearchDataset(
        dataset,
        parsed,
        normalizedQuery,
      );
      return {
        dataset,
        relevanceScore: Math.min(99, Math.round(score)),
        matchReason: reasons.join(' · ') || 'Matched your search',
      };
    })
    .filter((result) => result.relevanceScore >= 25)
    .sort((left, right) => right.relevanceScore - left.relevanceScore);
}

export function recommendationScore(
  source: Dataset,
  candidate: Dataset,
): number {
  let score = 0;
  if (candidate.topicSlug === source.topicSlug) {
    score += 50;
  }
  const sharedKeywords = candidate.keywords.filter((keyword) =>
    source.keywords.includes(keyword),
  );
  score += sharedKeywords.length * 20;
  if (candidate.region === source.region) {
    score += 15;
  }
  return score;
}
