import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageStateComponent } from '@app/shared/ui/page-state/page-state.component';
import type { PageStateVariant } from '@app/shared/ui/page-state/page-state.component';
import { ButtonComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-dataset-detail-fallback',
  imports: [RouterLink, PageStateComponent, ButtonComponent],
  templateUrl: './dataset-detail-fallback.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetDetailFallbackComponent {
  readonly variant = input<PageStateVariant>('empty');
  readonly title = input.required<string>();
  readonly label = input('');
  readonly message = input('');
}
