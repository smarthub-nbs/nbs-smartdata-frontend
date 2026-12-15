import { Dataset } from '@app/features/datasets';

export interface SmartSearchResult {
  dataset: Dataset;
  relevanceScore: number;
  matchReason: string;
}

export type CensusAvailability = 'ready' | 'empty' | 'unavailable';

export type CensusFailure = 'none' | 'server' | 'network';

export interface CensusSearchOutcome {
  datasets: Dataset[];
  availability: CensusAvailability;
  failure: CensusFailure;
}

export interface SmartSearchResponse {
  query: string;
  answer: string;
  answerFacts: string[];
  usedAi: boolean;
  aiModel: string | null;
  interpretation: string;
  results: SmartSearchResult[];
  suggestedIndicators: string[];
  censusAvailability: CensusAvailability;
  censusFailure: CensusFailure;
}

export interface SearchExampleQuery {
  label: string;
  query: string;
}
