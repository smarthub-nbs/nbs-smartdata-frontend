import {
  DestroyRef,
  Injectable,
  NgZone,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  forkJoin,
  map,
  of,
  switchMap,
} from 'rxjs';
import {
  ExploreChartType,
  RegionalValue,
} from '@app/features/explore/models/explore.model';
import { downloadTextFile } from '@app/shared/charts/chart-export.util';
import {
  trendForPeriod,
  trendPeriods,
} from '@app/features/explore/utils/explore-period.util';
import { ExploreDataService } from '@app/features/explore/services/explore-data.service';
import {
  SeriesCitation,
  seriesCitation,
} from '@app/shared/citation/series-citation.util';
import { groupExploreIndicators } from '@app/features/explore/utils/explore-indicator-groups.util';
import {
  exploreQueryParams,
  exploreRouteAction,
} from '@app/features/explore/utils/explore-route.util';
import {
  exploreCsvFile,
  exploreDisplayGrain,
  exploreTablePlaces,
} from '@app/features/explore/utils/explore-table.util';
import {
  AreaFilterValue,
  GeoFrame,
  GeoGrain,
  GeoPlace,
  GRAIN_LABEL,
  NEXT_GRAIN,
  NATIONAL_AREA_CODE,
  OVERVIEW_FRAME,
  areaFilterValue,
  breadcrumbLabels,
  canDrillGrain,
  displayAreaName,
  displayMeasure,
  drillInto,
  formatCensusNumber,
  frameForMacro,
  frameForRegion,
  frameFromAreaFilter,
  framesEqual,
  geoChartQuery,
  overviewHint,
  parseFrame,
  publicIndicatorLead,
  regionsForMacro,
  selectedRegionKey,
  sortOverviewCards,
} from '@app/shared/geo/census-geo.util';

@Injectable()
export class ExploreWorkspaceStore {
  readonly exploreData = inject(ExploreDataService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  readonly selectedId = signal(this.exploreData.getDefaultIndicatorId());
  readonly chartType = signal<ExploreChartType>('bar');
  private readonly chartDefaultFor = signal<string | null>(null);
  readonly period = signal('');
  readonly frame = signal<GeoFrame>(OVERVIEW_FRAME);

  readonly selectedIndicator = computed(() =>
    this.exploreData.getIndicator(this.selectedId()),
  );
  readonly periodOptions = computed(() =>
    trendPeriods(this.selectedIndicator()),
  );
  readonly trendIndicator = computed(() => {
    const indicator = this.selectedIndicator();
    return indicator ? trendForPeriod(indicator, this.period()) : undefined;
  });
  readonly isCensus = computed(
    () => this.selectedIndicator()?.kind === 'census-geo',
  );
  readonly isOverview = computed(() => this.frame().grain === 'overview');

  private readonly censusQuery = computed(() => {
    const indicator = this.selectedIndicator();
    const frame = this.frame();
    if (!indicator?.fileId || indicator.kind !== 'census-geo') {
      return null;
    }
    return {
      fileId: indicator.fileId,
      yField: indicator.yField ?? ('data_value' as const),
      grain: frame.grain,
      frame,
      requestId: [
        indicator.fileId,
        frame.grain,
        frame.macro,
        frame.path.map((place) => place.key).join('>'),
        String(this.grainRetry()),
      ].join(':'),
    };
  });

  private readonly regionQuery = computed(() => {
    const indicator = this.selectedIndicator();
    if (!indicator?.fileId || indicator.kind !== 'census-geo') {
      return null;
    }
    return {
      fileId: indicator.fileId,
      yField: indicator.yField ?? ('data_value' as const),
    };
  });

  readonly overviewRows = signal<RegionalValue[]>([]);
  readonly regionRows = signal<RegionalValue[]>([]);
  readonly grainRows = signal<RegionalValue[]>([]);
  readonly grain = signal<GeoGrain>('overview');
  readonly placesLoading = signal(false);
  readonly placesError = signal<string | null>(null);
  private readonly grainRetry = signal(0);

  readonly places = computed(() =>
    this.isOverview() ? this.overviewRows() : this.grainRows(),
  );
  readonly displayGrain = computed(() =>
    exploreDisplayGrain(this.placesLoading(), this.grain(), this.frame().grain),
  );
  readonly catalogErrorMessage = computed(() => {
    const state = this.exploreData.catalogLoadState();
    return state.status === 'error' ? state.message : null;
  });
  readonly indicatorGroups = computed(() =>
    groupExploreIndicators(this.exploreData.allIndicators()),
  );
  readonly areaValue = computed(() => areaFilterValue(this.frame()));
  readonly regionKey = computed(() => selectedRegionKey(this.frame()));
  readonly regionOptions = computed(() => {
    const indicator = this.selectedIndicator();
    if (!indicator) {
      return [] as GeoPlace[];
    }
    return regionsForMacro(
      this.regionRows().flatMap((row) =>
        row.key ? [{ key: row.key, label: row.region }] : [],
      ),
      this.frame().macro,
    );
  });
  readonly overviewCards = computed(() => {
    return sortOverviewCards(
      this.places().map((row) => ({
        key: row.key ?? row.region,
        label: displayAreaName(row.region, row.key ?? ''),
        value: row.value,
      })),
    );
  });
  readonly nationalHero = computed(
    () =>
      this.overviewCards().find((card) => card.key === NATIONAL_AREA_CODE) ??
      this.overviewCards()[0] ??
      null,
  );
  readonly nationalParts = computed(() =>
    this.overviewCards().filter((card) => card.key !== NATIONAL_AREA_CODE),
  );
  readonly indicatorLead = computed(() => {
    const indicator = this.selectedIndicator();
    if (!indicator) {
      return 'Official figures for one place at a time — no download required.';
    }
    return publicIndicatorLead(indicator.description);
  });
  readonly measureLabel = computed(() => {
    const indicator = this.selectedIndicator();
    if (!indicator) {
      return 'value';
    }
    return displayMeasure(indicator.unit, indicator.name);
  });
  readonly placesTruncated = computed(() => {
    const indicator = this.selectedIndicator();
    if (!indicator?.fileId || !this.isCensus() || this.isOverview()) {
      return false;
    }
    const limit = geoChartQuery(
      this.frame(),
      indicator.yField ?? 'data_value',
    ).limit;
    return this.grainRows().length >= limit;
  });
  readonly regionFilterLabel = computed(() => {
    const next = this.nextGrainLabel();
    return next ? `Open ${next.toLowerCase()} in` : 'Region';
  });
  readonly crumbs = computed(() => breadcrumbLabels(this.frame()));
  readonly grainLabel = computed(() => GRAIN_LABEL[this.displayGrain()]);
  readonly nextGrainLabel = computed(() => {
    const next = NEXT_GRAIN[this.displayGrain()];
    return next ? GRAIN_LABEL[next] : null;
  });
  readonly figureCount = computed(() => this.tablePlaces().length);
  readonly hasCitation = computed(
    () => (this.selectedIndicator()?.citationFacts?.periods.length ?? 0) > 0,
  );
  readonly figurePending = computed(
    () => this.selectedIndicator()?.figure === 'pending',
  );
  readonly selectedAreaLabel = computed(() => {
    if (this.isOverview()) {
      return this.nationalHero()?.label ?? '';
    }
    const crumbs = this.crumbs();
    return crumbs[crumbs.length - 1]?.label ?? '';
  });

  citationFor(area: string): SeriesCitation | null {
    const indicator = this.selectedIndicator();
    const facts = indicator?.citationFacts;
    if (!indicator || !facts) {
      return null;
    }
    return seriesCitation({
      indicator: facts.indicator,
      area,
      periods: facts.periods,
      sourceLabel: indicator.name,
      sourceUrl: `/datasets/${indicator.id}`,
      unit: indicator.measureUnit,
      revision: indicator.revision,
    });
  }
  readonly canDrill = computed(
    () => this.isCensus() && canDrillGrain(this.displayGrain()),
  );
  readonly tablePlaces = computed(() =>
    exploreTablePlaces({
      census: this.isCensus(),
      overview: this.isOverview(),
      cards: this.overviewCards(),
      places: this.places(),
      regional: this.selectedIndicator()?.regional ?? [],
    }),
  );

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.applySearchParams(params, false);
      });

    effect(() => {
      const state = this.exploreData.catalogLoadState();
      if (state.status !== 'success') {
        return;
      }
      this.applySearchParams(this.route.snapshot.queryParamMap, true);
    });

    effect(() => {
      const indicator = this.selectedIndicator();
      if (!indicator || indicator.figure !== 'pending') {
        return;
      }
      this.exploreData.ensureFigure(indicator.id);
    });

    effect(() => {
      const indicator = this.selectedIndicator();
      if (!indicator || indicator.figure === 'pending') {
        return;
      }
      if (this.chartDefaultFor() === indicator.id) {
        return;
      }
      this.chartDefaultFor.set(indicator.id);
      this.chartType.set(indicator.kind === 'census-geo' ? 'bar' : 'line');
    });

    toObservable(this.regionQuery)
      .pipe(
        distinctUntilChanged(
          (left, right) =>
            left?.fileId === right?.fileId && left?.yField === right?.yField,
        ),
        switchMap((query) => {
          if (!query) {
            return of({
              overview: [] as RegionalValue[],
              regions: [] as RegionalValue[],
            });
          }
          queueMicrotask(() => this.placesLoading.set(true));
          return forkJoin({
            overview: this.exploreData
              .getPlaces(
                query.fileId,
                geoChartQuery(OVERVIEW_FRAME, query.yField),
              )
              .pipe(catchError(() => of([] as RegionalValue[]))),
            regions: this.exploreData
              .getPlaces(
                query.fileId,
                geoChartQuery(frameForMacro('all'), query.yField),
              )
              .pipe(catchError(() => of([] as RegionalValue[]))),
          });
        }),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.zone.run(() => {
          this.overviewRows.set(result.overview);
          this.regionRows.set(result.regions);
          if (this.isOverview()) {
            this.placesLoading.set(false);
          }
        });
      });

    toObservable(this.censusQuery)
      .pipe(
        distinctUntilChanged(
          (left, right) => left?.requestId === right?.requestId,
        ),
        switchMap((query) => {
          if (!query || query.grain === 'overview') {
            return of({
              rows: [] as RegionalValue[],
              grain: 'overview' as GeoGrain,
              error: null as string | null,
            });
          }
          queueMicrotask(() => {
            this.placesLoading.set(true);
            this.placesError.set(null);
          });
          return this.exploreData
            .getCensusPlaces(query.fileId, query.frame, query.yField)
            .pipe(
              map((result) => ({
                rows: result.rows,
                grain: result.grain,
                error: null as string | null,
              })),
              catchError(() =>
                of({
                  rows: [] as RegionalValue[],
                  grain: query.grain,
                  error: 'Could not load figures for this place.',
                }),
              ),
            );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.zone.run(() => {
          this.grainRows.set(result.rows);
          this.grain.set(result.grain);
          this.placesError.set(result.error ?? null);
          if (!this.isOverview()) {
            this.placesLoading.set(false);
          }
        });
      });
  }

  onSelectIndicator(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.onIndicatorChange(event.target.value);
    }
  }

  onPeriodChange(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }
    const value = event.target.value;
    this.period.set(this.periodOptions().includes(value) ? value : '');
  }

  onChartTypeChange(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }
    const value = event.target.value;
    if (value === 'line' || value === 'bar') {
      this.chartType.set(value);
    }
  }

  onIndicatorChange(id: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { indicator: id, area: 'national', place: null },
      queryParamsHandling: 'merge',
    });
  }

  onAreaChange(value: AreaFilterValue): void {
    this.commitFrame(frameFromAreaFilter(value), 'push');
  }

  onRegionChange(key: string): void {
    if (!key) {
      this.commitFrame(frameFromAreaFilter(this.areaValue()), 'push');
      return;
    }
    const region = this.regionOptions().find((option) => option.key === key);
    if (!region) {
      return;
    }
    this.commitFrame(frameForRegion(region, this.frame().macro), 'push');
  }

  openCrumb(next: GeoFrame | null): void {
    if (next) {
      this.commitFrame(next, 'push');
    }
  }

  drill(place: GeoPlace): void {
    if (!this.canDrill()) {
      return;
    }
    this.commitFrame(drillInto(this.frame(), place), 'push');
  }

  onPlaceActivate(row: RegionalValue): void {
    const key = row.key;
    if (!key || !this.canDrill()) {
      return;
    }
    this.drill({ key, label: row.region });
  }

  overviewAction(code: string): string {
    return overviewHint(code);
  }

  formatCensus(value: number): string {
    return formatCensusNumber(value);
  }

  retryGrain(): void {
    this.grainRetry.update((count) => count + 1);
  }

  exportTableCsv(): void {
    const indicator = this.selectedIndicator();
    if (!indicator) {
      return;
    }
    const file = exploreCsvFile(
      indicator.id,
      this.displayGrain(),
      this.measureLabel(),
      this.tablePlaces(),
    );
    downloadTextFile(file.filename, file.text);
  }

  retryLoad(): void {
    this.exploreData.refreshIndicators();
  }

  private commitFrame(frame: GeoFrame, history: 'push' | 'replace'): void {
    this.frame.set(frame);
    this.writeExploreParams(history);
  }

  private applySearchParams(params: ParamMap, fromCatalog: boolean): void {
    const requested = params.get('indicator');
    const catalog = this.exploreData.catalogLoadState();
    const action = exploreRouteAction({
      requestedId: requested,
      known: requested ? this.exploreData.getIndicator(requested) : undefined,
      fromCatalog,
      catalogReady: catalog.status === 'success',
      catalog: catalog.status === 'success' ? catalog.data : [],
      defaultId: this.exploreData.getDefaultIndicatorId(),
      current: this.exploreData.getIndicator(this.selectedId()),
    });
    if (!action) {
      return;
    }

    this.applyIndicator(action.indicatorId, false);
    if (action.replaceOverview) {
      this.frame.set(OVERVIEW_FRAME);
      this.writeExploreParams('replace');
      return;
    }
    if (!action.readFrame) {
      return;
    }

    const next = parseFrame(params.get('area'), params.get('place'));
    if (!framesEqual(this.frame(), next)) {
      this.frame.set(next);
    }
  }

  private writeExploreParams(history: 'push' | 'replace'): void {
    const query = exploreQueryParams(
      this.selectedId(),
      this.selectedIndicator()?.kind === 'census-geo',
      this.frame(),
    );
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: query,
      queryParamsHandling: 'merge',
      replaceUrl: history === 'replace',
    });
  }

  private applyIndicator(id: string, resetFrame: boolean): void {
    if (this.selectedId() !== id) {
      this.selectedId.set(id);
      this.period.set('');
      this.chartDefaultFor.set(null);
      const indicator = this.exploreData.getIndicator(id);
      if (indicator && indicator.figure !== 'pending') {
        this.chartType.set(indicator.kind === 'census-geo' ? 'bar' : 'line');
        this.chartDefaultFor.set(id);
      }
    }
    if (resetFrame) {
      this.frame.set(OVERVIEW_FRAME);
    }
  }
}
