import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecommendedDatasetsComponent } from '@app/features/search/components/recommended-datasets.component';
import { SearchDataVisualizationComponent } from '@app/features/search/components/search-data-visualization.component';
import { SearchResultCardComponent } from '@app/features/search/components/search-result-card.component';
import { SmartSearchResponse } from '@app/features/search/models/smart-search.model';
import { PageStateComponent } from '@app/shared/components/page-state/page-state.component';
import { ButtonComponent } from '@shared/ui';

@Component({
  selector: 'app-search-results',
  standalone: true,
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
}
