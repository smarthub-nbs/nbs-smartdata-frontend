import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExploreCensusChartComponent } from '@app/features/explore/components/explore-census-chart.component';
import { ExploreControlsComponent } from '@app/features/explore/components/explore-controls.component';
import { ExploreFiguresTableComponent } from '@app/features/explore/components/explore-figures-table.component';
import { ExploreOverviewComponent } from '@app/features/explore/components/explore-overview.component';
import { ExploreSeriesChartComponent } from '@app/features/explore/components/explore-series-chart.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { PageStateComponent } from '@app/shared/components/page-state/page-state.component';
import { ButtonComponent } from '@shared/ui';

@Component({
  selector: 'app-explore-page',
  standalone: true,
  imports: [
    ButtonComponent,
    PageStateComponent,
    RouterLink,
    ExploreControlsComponent,
    ExploreOverviewComponent,
    ExploreCensusChartComponent,
    ExploreSeriesChartComponent,
    ExploreFiguresTableComponent,
  ],
  templateUrl: './explore-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExploreWorkspaceStore],
})
export class ExplorePageComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
  private readonly seriesChart = viewChild(ExploreSeriesChartComponent);

  protected exportTrend(): void {
    this.seriesChart()?.exportTrend();
  }
}
