import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExploreContextComponent } from '@app/features/explore/components/explore-context.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';

@Component({
  selector: 'app-explore-overview',
  standalone: true,
  imports: [RouterLink, ExploreContextComponent],
  templateUrl: './explore-overview.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreOverviewComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
}
