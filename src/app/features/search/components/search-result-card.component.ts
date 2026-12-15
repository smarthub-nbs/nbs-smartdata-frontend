import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import { IconComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-search-result-card',
  imports: [RouterLink, IconComponent],
  templateUrl: './search-result-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchResultCardComponent {
  readonly result = input.required<SmartSearchResult>();
  readonly isHubDataset = computed(() => {
    const id = this.result().dataset.id;
    return !id.startsWith('tisp-') && !id.startsWith('external-tisp-');
  });
  readonly hubLink = computed(() =>
    this.isHubDataset() || !this.result().dataset.sourceUrl
      ? ['/datasets', this.result().dataset.id]
      : null,
  );
  readonly externalHref = computed(() =>
    this.hubLink() ? null : (this.result().dataset.sourceUrl ?? null),
  );
}
