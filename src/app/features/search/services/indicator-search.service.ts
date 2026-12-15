import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';
import { Dataset } from '@app/features/datasets';
import { CensusSearchOutcome } from '@app/features/search/models/smart-search.model';

interface CachedTispSearchResponse {
  datasets: Dataset[];
}

const emptyCensus: CensusSearchOutcome = {
  datasets: [],
  availability: 'empty',
  failure: 'none',
};

@Injectable({ providedIn: 'root' })
export class IndicatorSearchService {
  private readonly api = inject(ApiService);

  search(query: string): Observable<CensusSearchOutcome> {
    const normalized = query.trim();
    if (!normalized) {
      return of({ datasets: [], availability: 'ready', failure: 'none' });
    }

    return this.api
      .post<CachedTispSearchResponse>('/v1/search/tisp-cache/', {
        query: normalized,
      })
      .pipe(
        map((response) => this.fromCache(response.datasets ?? [])),
        catchError((error: unknown) => of(this.unavailable(error))),
      );
  }

  private fromCache(datasets: Dataset[]): CensusSearchOutcome {
    if (datasets.length === 0) {
      return emptyCensus;
    }
    return { datasets, availability: 'ready', failure: 'none' };
  }

  private unavailable(error: unknown): CensusSearchOutcome {
    const status = error instanceof ApiError ? error.status : 0;
    return {
      datasets: [],
      availability: 'unavailable',
      failure: status === 0 ? 'network' : 'server',
    };
  }
}
