import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { Dataset, DatasetService } from '@app/features/datasets';
import { SmartSearchResponse } from '@app/features/search/models/smart-search.model';
import { AiAnswerService } from '@app/features/search/services/ai-answer.service';
import { IndicatorSearchService } from '@app/features/search/services/indicator-search.service';
import {
  ParsedQuery,
  parseSearchQuery,
  searchTokenForms,
} from '@app/features/search/search-query.parser';
import {
  rankSearchResults,
  recommendationScore,
} from '@app/features/search/utils/search-score.util';
import { mergeSearchDatasets } from '@app/features/search/utils/search-merge.util';
import {
  buildSearchAnswer,
  buildSearchAnswerFacts,
  buildSearchInterpretation,
  normalizeRetrievalQuery,
  suggestSearchIndicators,
} from '@app/features/search/utils/search-answer.util';

function dedupeById(datasets: Dataset[]): Dataset[] {
  return [
    ...new Map(datasets.map((dataset) => [dataset.id, dataset])).values(),
  ];
}

@Injectable({ providedIn: 'root' })
export class SmartSearchService {
  private readonly datasetService = inject(DatasetService);
  private readonly tispSearch = inject(IndicatorSearchService);
  private readonly aiAnswer = inject(AiAnswerService);

  smartSearch(query: string): Observable<SmartSearchResponse> {
    const trimmed = query.trim();
    const retrievalQuery = normalizeRetrievalQuery(trimmed);
    const parsed = parseSearchQuery(retrievalQuery);

    const catalogSearches = this.catalogQueries(parsed, retrievalQuery).map(
      (term) =>
        this.datasetService.searchCatalog(term).pipe(catchError(() => of([]))),
    );

    return forkJoin({
      catalog: forkJoin(catalogSearches).pipe(
        map((groups) => dedupeById(groups.flat())),
      ),
      tisp: this.tispSearch.search(retrievalQuery),
    }).pipe(
      map(({ catalog, tisp }) => {
        const datasets = mergeSearchDatasets(catalog, tisp);
        const results = rankSearchResults(datasets, parsed, retrievalQuery);
        const answerFacts = buildSearchAnswerFacts(results);
        return {
          query: trimmed,
          answer: buildSearchAnswer(trimmed, results, answerFacts),
          answerFacts,
          usedAi: false,
          aiModel: null,
          interpretation: buildSearchInterpretation(parsed, results.length),
          results,
          suggestedIndicators: suggestSearchIndicators(parsed),
        };
      }),
      switchMap((response) => this.enhanceWithAi(response)),
    );
  }

  private catalogQueries(
    parsed: ParsedQuery,
    retrievalQuery: string,
  ): string[] {
    const terms = new Set<string>([retrievalQuery]);
    for (const token of parsed.tokens) {
      for (const form of searchTokenForms(token)) {
        terms.add(form);
      }
    }
    return [...terms];
  }

  getRecommendations(datasetId: string, limit = 3): Dataset[] {
    const source = this.datasetService.getById(datasetId);
    if (!source) {
      return [];
    }

    const candidates = this.datasetService
      .listDatasets()
      .filter((d) => d.id !== datasetId);

    return candidates
      .map((dataset) => ({
        dataset,
        score: recommendationScore(source, dataset),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item.dataset);
  }

  private enhanceWithAi(
    response: SmartSearchResponse,
  ): Observable<SmartSearchResponse> {
    if (response.results.length === 0) {
      return of(response);
    }

    return this.aiAnswer
      .generateAnswer({
        query: response.query,
        deterministicAnswer: response.answer,
        facts: response.answerFacts,
        results: response.results,
      })
      .pipe(
        map((aiResponse) => ({
          ...response,
          answer: aiResponse.answer || response.answer,
          usedAi: aiResponse.usedAi,
          aiModel: aiResponse.model,
        })),
        catchError(() => of(response)),
      );
  }
}
