import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
} from '@angular/core';
import { ExploreGeoFilterComponent } from '@app/features/explore/components/explore-geo-filter.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { ButtonComponent } from '@shared/ui';

@Component({
  selector: 'app-explore-controls',
  standalone: true,
  imports: [ButtonComponent, ExploreGeoFilterComponent],
  templateUrl: './explore-controls.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreControlsComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
  readonly exportTrend = output<void>();
}
