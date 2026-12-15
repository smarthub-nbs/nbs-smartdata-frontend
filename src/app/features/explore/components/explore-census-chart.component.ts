import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { RegionalComparisonChartComponent } from '@app/features/explore/components/regional-comparison-chart.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { downloadCanvasAsPng } from '@app/shared/charts/chart-export.util';
import { ButtonComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-explore-census-chart',
  imports: [ButtonComponent, RegionalComparisonChartComponent, RouterLink],
  templateUrl: './explore-census-chart.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreCensusChartComponent {
  protected readonly workspace = inject(ExploreWorkspaceStore);
  private readonly chart = viewChild<RegionalComparisonChartComponent>(
    'censusRegionalChart',
  );

  protected exportRegional(): void {
    const canvas = this.chart()?.getCanvas();
    const indicator = this.workspace.selectedIndicator();
    if (canvas && indicator) {
      downloadCanvasAsPng(canvas, `${indicator.id}-regional.png`);
    }
  }
}
