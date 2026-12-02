import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IndicatorChartComponent } from '@app/features/explore/components/indicator-chart.component';
import { RegionalComparisonChartComponent } from '@app/features/explore/components/regional-comparison-chart.component';
import { ExploreGeoFilterComponent } from '@app/features/explore/components/explore-geo-filter.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import {
  downloadCanvasAsPng,
  downloadTextFile,
} from '@app/features/explore/utils/chart-export.util';
import { PageStateComponent } from '@app/shared/components/page-state/page-state.component';
import { ButtonComponent } from '@shared/ui';

@Component({
  selector: 'app-explore-page',
  standalone: true,
  imports: [
    ButtonComponent,
    IndicatorChartComponent,
    RegionalComparisonChartComponent,
    ExploreGeoFilterComponent,
    PageStateComponent,
    RouterLink,
  ],
  templateUrl: './explore-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExploreWorkspaceStore],
})
export class ExplorePageComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
  private readonly trendChartRef =
    viewChild<IndicatorChartComponent>('trendChart');
  private readonly censusRegionalChartRef =
    viewChild<RegionalComparisonChartComponent>('censusRegionalChart');
  private readonly timeSeriesRegionalChartRef =
    viewChild<RegionalComparisonChartComponent>('timeSeriesRegionalChart');

  protected exportTrendChart(): void {
    const canvas = this.trendChartRef()?.getCanvas();
    const indicator = this.workspace.selectedIndicator();
    if (canvas && indicator) {
      downloadCanvasAsPng(canvas, `${indicator.id}-trend.png`);
    }
  }

  protected exportRegionalChart(): void {
    const canvas =
      this.censusRegionalChartRef()?.getCanvas() ??
      this.timeSeriesRegionalChartRef()?.getCanvas();
    const indicator = this.workspace.selectedIndicator();
    if (canvas && indicator) {
      downloadCanvasAsPng(canvas, `${indicator.id}-regional.png`);
    }
  }

  protected exportTableCsv(): void {
    const indicator = this.workspace.selectedIndicator();
    if (!indicator) {
      return;
    }
    const header = `Place,${this.workspace.measureLabel()}`;
    const lines = this.workspace.tablePlaces().map((row) => {
      const name = `"${row.region.replaceAll('"', '""')}"`;
      return `${name},${row.value}`;
    });
    downloadTextFile(
      `${indicator.id}-${this.workspace.displayGrain()}.csv`,
      [header, ...lines].join('\n'),
    );
  }
}
