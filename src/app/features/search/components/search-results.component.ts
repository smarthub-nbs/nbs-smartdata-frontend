import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecommendedDatasetsComponent } from '@app/features/search/components/recommended-datasets.component';
import { SearchDataVisualizationComponent } from '@app/features/search/components/search-data-visualization.component';
import { SearchResultCardComponent } from '@app/features/search/components/search-result-card.component';
import { SmartSearchResponse } from '@app/features/search/models/smart-search.model';
import {
  EMPTY_SEARCH_RESULT_FILTER,
  SearchResultFilter,
  filterSearchResults,
  searchFilterChoices,
} from '@app/features/search/utils/search-result-filter.util';
import { PageStateComponent } from '@app/shared/ui/page-state/page-state.component';
import { ButtonComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-search-results',
  imports: [
    RouterLink,
    ButtonComponent,
    SearchResultCardComponent,
    SearchDataVisualizationComponent,
    RecommendedDatasetsComponent,
    PageStateComponent,
  ],
  templateUrl: './search-results.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchResultsComponent {
  readonly response = input.required<SmartSearchResponse>();
  readonly showVisualization = input(false);
  readonly topResultId = input<string | null>(null);
  readonly visualize = output<void>();

  private readonly seenQuery = signal('');
  protected readonly filter = signal<SearchResultFilter>(
    EMPTY_SEARCH_RESULT_FILTER,
  );

  protected readonly choices = computed(() =>
    searchFilterChoices(this.response().results),
  );
  protected readonly visibleResults = computed(() =>
    filterSearchResults(this.response().results, this.filter()),
  );
  protected readonly filtersActive = computed(() =>
    Object.values(this.filter()).some((value) => value !== ''),
  );
  protected readonly canVisualize = computed(() =>
    this.visibleResults().some(
      (result) => (result.dataset.figures?.length ?? 0) > 0,
    ),
  );

  constructor() {
    effect(() => {
      const query = this.response().query;
      if (query === this.seenQuery()) {
        return;
      }
      this.seenQuery.set(query);
      this.filter.set(EMPTY_SEARCH_RESULT_FILTER);
    });
  }

  protected setFilter(key: keyof SearchResultFilter, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filter.update((current) => ({ ...current, [key]: value }));
  }

  protected clearFilters(): void {
    this.filter.set(EMPTY_SEARCH_RESULT_FILTER);
  }
}
