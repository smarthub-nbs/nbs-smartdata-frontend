import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { RegionalComparisonChartComponent } from '@app/features/explore/components/regional-comparison-chart.component';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { downloadCanvasAsPng } from '@app/features/explore/utils/chart-export.util';
import { ButtonComponent } from '@shared/ui';

@Component({
  selector: 'app-explore-census-chart',
  standalone: true,
  imports: [ButtonComponent, RegionalComparisonChartComponent],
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
