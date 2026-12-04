import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExploreCensusChartComponent } from '@app/features/explore/components/explore-census-chart.component';
import { ExploreControlsComponent } from '@app/features/explore/components/explore-controls.component';
import { ExploreFiguresTableComponent } from '@app/features/explore/components/explore-figures-table.component';
import { ExploreOverviewComponent } from '@app/features/explore/components/explore-overview.component';
import { ExploreSeriesChartComponent } from '@app/features/explore/components/explore-series-chart.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { PageStateComponent } from '@app/shared/ui/page-state/page-state.component';
import { ButtonComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-explore-page',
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
  private readonly censusChart = viewChild(ExploreCensusChartComponent);
  protected readonly figureView = signal<'chart' | 'table'>('chart');
  protected readonly canSwitchFigure = computed(
    () =>
      this.workspace.hasCitation() &&
      !(this.workspace.isCensus() && this.workspace.isOverview()),
  );

  protected exportTrend(): void {
    this.seriesChart()?.exportTrend();
  }

  protected exportRegional(): void {
    const censusChart = this.censusChart();
    if (censusChart) {
      censusChart.exportRegional();
      return;
    }
    this.seriesChart()?.exportRegional();
  }

  protected exportTable(): void {
    this.workspace.exportTableCsv();
  }
}
