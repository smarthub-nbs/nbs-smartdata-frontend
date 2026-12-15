import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { ButtonComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-explore-figures-table',
  imports: [ButtonComponent],
  templateUrl: './explore-figures-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreFiguresTableComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
}
