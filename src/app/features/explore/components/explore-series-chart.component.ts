import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { ExploreContextComponent } from '@app/features/explore/components/explore-context.component';
import { IndicatorChartComponent } from '@app/features/explore/components/indicator-chart.component';
import { RegionalComparisonChartComponent } from '@app/features/explore/components/regional-comparison-chart.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { downloadCanvasAsPng } from '@app/shared/charts/chart-export.util';

@Component({
  standalone: true,
  selector: 'app-explore-series-chart',
  imports: [
    ExploreContextComponent,
    IndicatorChartComponent,
    RegionalComparisonChartComponent,
  ],
  templateUrl: './explore-series-chart.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreSeriesChartComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
  private readonly trendChart =
    viewChild<IndicatorChartComponent>('trendChart');
  private readonly regionalChart = viewChild<RegionalComparisonChartComponent>(
    'timeSeriesRegionalChart',
  );

  exportTrend(): void {
    this.download(this.trendChart()?.getCanvas(), 'trend');
  }

  exportRegional(): void {
    this.download(this.regionalChart()?.getCanvas(), 'regional');
  }

  private download(
    canvas: HTMLCanvasElement | null | undefined,
    suffix: string,
  ): void {
    const indicator = this.workspace.selectedIndicator();
    if (canvas && indicator) {
      downloadCanvasAsPng(canvas, `${indicator.id}-${suffix}.png`);
    }
  }
}
