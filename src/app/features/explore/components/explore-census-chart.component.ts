import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { ExploreContextComponent } from '@app/features/explore/components/explore-context.component';
import { RegionalComparisonChartComponent } from '@app/features/explore/components/regional-comparison-chart.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { downloadCanvasAsPng } from '@app/shared/charts/chart-export.util';

@Component({
  standalone: true,
  selector: 'app-explore-census-chart',
  imports: [ExploreContextComponent, RegionalComparisonChartComponent],
  templateUrl: './explore-census-chart.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreCensusChartComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
  private readonly chart = viewChild<RegionalComparisonChartComponent>(
    'censusRegionalChart',
  );

  exportRegional(): void {
    const canvas = this.chart()?.getCanvas();
    const indicator = this.workspace.selectedIndicator();
    if (canvas && indicator) {
      downloadCanvasAsPng(canvas, `${indicator.id}-regional.png`);
    }
  }
}
