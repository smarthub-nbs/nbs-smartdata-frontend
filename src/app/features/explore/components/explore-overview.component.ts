import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';

@Component({
  selector: 'app-explore-overview',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './explore-overview.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreOverviewComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
}
