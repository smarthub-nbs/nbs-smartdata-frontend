import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Chart, ChartConfiguration, Chart as ChartInstance } from 'chart.js';
import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import { searchVisualizationPoints } from '@app/features/search/utils/search-visualization.util';
import { ensureChartJsRegistered } from '@app/shared/charts/chart-js.util';
import {
  CHART_COLORS,
  chartAxisTicksColor,
  chartGridColor,
  chartLegendOptions,
  chartTooltipOptions,
} from '@app/shared/charts/chart-colors.util';

type SearchViewType = 'cards' | 'bar' | 'line' | 'pie' | 'pyramid';

@Component({
  standalone: true,
  selector: 'app-search-data-visualization',
  imports: [DecimalPipe],
  templateUrl: './search-data-visualization.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchDataVisualizationComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly results = input.required<SmartSearchResult[]>();
  protected readonly viewType = signal<SearchViewType>('cards');
  protected readonly panelHeight = signal(520);
  protected readonly chartHeight = computed(() =>
    Math.max(240, this.panelHeight() - 190),
  );
  protected readonly points = computed(() =>
    searchVisualizationPoints(this.results()),
  );
  protected readonly pyramidData = computed(
    () =>
      this.results()
        .map((result) => result.dataset.searchVisualization)
        .find(
          (visualization) => visualization?.type === 'population-pyramid',
        ) ?? null,
  );
  protected readonly hasChartData = computed(
    () => Boolean(this.pyramidData()) || this.points().length > 1,
  );
  protected readonly availableViews = computed<SearchViewType[]>(() =>
    this.pyramidData() ? ['cards', 'pyramid'] : ['cards', 'bar', 'line', 'pie'],
  );
  protected readonly recommendedView = computed<SearchViewType>(() => {
    if (this.pyramidData()) return 'pyramid';
    const points = this.points();
    if (points.length < 2) return 'cards';
    const hasMultipleYears = this.results()
      .flatMap((result) => result.dataset.dataSummary ?? '')
      .join(' ')
      .match(/\b(?:19|20)\d{2}\b/g);
    return hasMultipleYears && new Set(hasMultipleYears).size > 1
      ? 'line'
      : 'bar';
  });
  private readonly canvasRef =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: ChartInstance | null = null;
  private viewReady = false;
  private resizeStartY = 0;
  private resizeStartHeight = 520;
  private isResizing = false;
  private activeResultsKey = '';

  constructor() {
    effect(() => {
      const results = this.results();
      const resultsKey = results.map((result) => result.dataset.id).join('|');
      if (resultsKey !== this.activeResultsKey) {
        this.activeResultsKey = resultsKey;
        this.viewType.set(
          results.some(
            (result) =>
              result.dataset.searchVisualization?.type === 'population-pyramid',
          )
            ? 'pyramid'
            : 'cards',
        );
      }
      this.viewType();
      if (this.viewReady) {
        this.renderChart();
      }
    });
    this.destroyRef.onDestroy(() => this.destroyChart());
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderChart();
  }

  protected selectView(type: SearchViewType): void {
    this.viewType.set(type);
  }

  protected startResize(event: PointerEvent): void {
    event.preventDefault();
    this.isResizing = true;
    this.resizeStartY = event.clientY;
    this.resizeStartHeight = this.panelHeight();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  protected resizePanel(event: PointerEvent): void {
    if (!this.isResizing) return;
    const nextHeight =
      this.resizeStartHeight + event.clientY - this.resizeStartY;
    this.panelHeight.set(Math.min(820, Math.max(400, nextHeight)));
  }

  protected stopResize(): void {
    this.isResizing = false;
  }

  protected resizeWithKeyboard(event: KeyboardEvent): void {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const direction = event.key === 'ArrowUp' ? -1 : 1;
    this.panelHeight.update((height) =>
      Math.min(820, Math.max(400, height + direction * 32)),
    );
  }

  private renderChart(): void {
    const canvas = this.canvasRef().nativeElement;
    const context = canvas.getContext('2d');
    const points = this.points();
    const type = this.viewType();
    if (!context) return;

    if (type === 'cards') {
      this.destroyChart();
      return;
    }

    if (type === 'pyramid') {
      this.renderPopulationPyramid(context);
      return;
    }

    if (points.length === 0) return;

    ensureChartJsRegistered();
    this.destroyChart();
    const labels = points.map((point) => `${point.label} · ${point.context}`);
    const values = points.map((point) => point.value);
    const colors = [...CHART_COLORS.series, '#78c6c0', '#f3df67', '#4bafd3'];
    const config: ChartConfiguration = {
      type,
      data: {
        labels,
        datasets: [
          {
            label: 'Search result values',
            data: values,
            borderColor: CHART_COLORS.primary,
            backgroundColor: type === 'pie' ? colors : CHART_COLORS.primarySoft,
            borderWidth: 2,
            fill: type === 'line',
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 650 },
        plugins: {
          legend: {
            ...chartLegendOptions(),
            display: type === 'pie',
            position: 'top',
          },
          tooltip: {
            ...chartTooltipOptions(),
            mode: 'index',
            intersect: false,
          },
        },
        scales:
          type === 'pie'
            ? undefined
            : {
                x: {
                  ticks: {
                    color: chartAxisTicksColor(),
                    autoSkip: false,
                    maxRotation: 55,
                    minRotation: 25,
                  },
                  grid: { color: chartGridColor() },
                },
                y: {
                  beginAtZero: true,
                  ticks: { color: chartAxisTicksColor() },
                  grid: { color: chartGridColor() },
                },
              },
      },
    };
    this.chart = new Chart(context, config);
  }

  private renderPopulationPyramid(context: CanvasRenderingContext2D): void {
    const pyramid = this.pyramidData();
    if (!pyramid) return;

    ensureChartJsRegistered();
    this.destroyChart();
    const labels = [...pyramid.labels].reverse();
    const male = [...pyramid.male].reverse().map((value) => -value);
    const female = [...pyramid.female].reverse();
    const config: ChartConfiguration<'bar'> = {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Male',
            data: male,
            backgroundColor: CHART_COLORS.primary,
            borderColor: CHART_COLORS.primary,
            borderWidth: 1,
          },
          {
            label: 'Female',
            data: female,
            backgroundColor: CHART_COLORS.accent,
            borderColor: CHART_COLORS.accent,
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        animation: { duration: 650 },
        plugins: {
          legend: {
            ...chartLegendOptions(),
            display: true,
            position: 'top',
          },
          tooltip: {
            ...chartTooltipOptions(),
            callbacks: {
              label: (item) =>
                `${item.dataset.label}: ${Math.abs(
                  Number(item.raw),
                ).toLocaleString()}`,
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            ticks: {
              color: chartAxisTicksColor(),
              callback: (value) => Math.abs(Number(value)).toLocaleString(),
            },
            grid: { color: chartGridColor() },
          },
          y: {
            stacked: true,
            ticks: { color: chartAxisTicksColor(), autoSkip: false },
            grid: { display: false },
          },
        },
      },
    };
    this.chart = new Chart(context, config);
  }

  private destroyChart(): void {
    this.chart?.destroy();
    this.chart = null;
  }
}
