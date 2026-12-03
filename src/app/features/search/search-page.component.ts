import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Observable, catchError, finalize, of, switchMap } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { SEARCH_EXAMPLE_QUERIES } from '@app/features/search/data/search-examples';
import { AiSearchingAnimationComponent } from '@app/features/search/components/ai-searching-animation.component';
import { SearchHeroComponent } from '@app/features/search/components/search-hero.component';
import { SearchResultsComponent } from '@app/features/search/components/search-results.component';
import { SmartSearchResponse } from '@app/features/search/models/smart-search.model';
import { SmartSearchService } from '@app/features/search/services/smart-search.service';
import { DatasetService } from '@app/features/datasets';
import { PageStateComponent } from '@app/shared/ui/page-state/page-state.component';
import { ButtonComponent, SearchBarComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-search-page',
  imports: [
    FormsModule,
    ButtonComponent,
    SearchBarComponent,
    SearchHeroComponent,
    SearchResultsComponent,
    AiSearchingAnimationComponent,
    PageStateComponent,
  ],
  templateUrl: './search-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPageComponent {
  private readonly smartSearch = inject(SmartSearchService);
  private readonly datasetService = inject(DatasetService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly examples = SEARCH_EXAMPLE_QUERIES;
  protected query = '';
  protected readonly loading = signal(false);
  protected readonly response = signal<SmartSearchResponse | null>(null);
  protected readonly hasSearched = signal(false);
  protected readonly searchError = signal<string | null>(null);
  protected readonly showVisualization = signal(false);

  protected readonly topResultId = signal<string | null>(null);
  private searchSerial = 0;

  constructor() {
    this.datasetService.ensureCatalogLoaded();

    this.route.queryParamMap
      .pipe(
        switchMap((params) => {
          const q = params.get('q') ?? '';
          this.query = q;
          if (!q.trim()) {
            this.clearSearch();
            return of(null);
          }
          return this.runSmartSearch(q);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if (!result) {
          return;
        }
        this.response.set(result);
        this.topResultId.set(result.results[0]?.dataset.id ?? null);
      });
  }

  protected runSearch(): void {
    this.onSearchSubmit(this.query.trim());
  }

  protected onSearchSubmit(query: string): void {
    this.query = query;
    void this.router.navigate(['/search'], {
      queryParams: query ? { q: query } : {},
    });
  }

  protected useExample(exampleQuery: string): void {
    this.query = exampleQuery;
    this.runSearch();
  }

  private clearSearch(): void {
    this.searchSerial += 1;
    this.loading.set(false);
    this.response.set(null);
    this.hasSearched.set(false);
    this.topResultId.set(null);
    this.searchError.set(null);
    this.showVisualization.set(false);
  }

  private runSmartSearch(
    query: string,
  ): Observable<SmartSearchResponse | null> {
    const serial = ++this.searchSerial;
    this.loading.set(true);
    this.hasSearched.set(true);
    this.searchError.set(null);
    this.showVisualization.set(false);

    return this.smartSearch.smartSearch(query).pipe(
      catchError((error: unknown) => {
        if (serial === this.searchSerial) {
          this.response.set(null);
          this.topResultId.set(null);
          this.searchError.set(this.resolveSearchError(error));
        }
        return of(null);
      }),
      finalize(() => {
        if (serial === this.searchSerial) {
          this.loading.set(false);
        }
      }),
    );
  }

  private resolveSearchError(error: unknown): string {
    if (error instanceof ApiError) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return 'Search is temporarily unavailable. Please try again.';
  }
}
