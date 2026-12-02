import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Observable,
  catchError,
  filter,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
} from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { Dataset } from '@app/features/discovery';
import {
  TispCensusRow,
  TispDatavalueRow,
  TispFilterPaneRow,
  TispSubgroup,
  cleanTitle,
  dedupeDatasets,
  extractYears,
  filterDatavaluesForQuery,
  inferTopic,
  mapCensusRow as toCensusDataset,
  prioritizeDatavalues,
  summarizeDatavalues,
  toFrequency,
  tokenize,
} from '@app/features/search/services/tisp-dataset.mapper';

interface TispPaginatedResponse<T> {
  results?: T[];
  data?: T[];
}

interface TispSubgroupOption {
  id: number;
  label: string;
}

interface TispSubgroupResponse {
  filter_options?: Record<string, TispSubgroupOption[]>;
  sub_group_map?: Record<string, number>;
}

interface KnownTispDatavalueLookup {
  matchTerms: string[];
  row: TispFilterPaneRow;
  subgroup: TispSubgroup;
}

interface CachedTispSearchResponse {
  datasets: Dataset[];
}

@Injectable({ providedIn: 'root' })
export class TispSearchService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly apiBaseUrl = '/tisp-api';
  private readonly sourceBaseUrl = 'https://tisp.nbs.go.tz:8000';

  private censusRows$?: Observable<TispCensusRow[]>;
  private filterRows$?: Observable<TispFilterPaneRow[]>;
  private readonly subgroupCache = new Map<
    number,
    Observable<TispSubgroup[]>
  >();
  private readonly knownSubgroups = new Map<number, TispSubgroup[]>([
    [189000, [{ subgroupkey: 1429736, subgroupName: 'Maize' }]],
  ]);
  private readonly knownDatavalueLookups: KnownTispDatavalueLookup[] = [
    {
      matchTerms: ['households', 'engaged', 'agriculture'],
      row: {
        indicatorkey: 189000,
        timeperiodkey: 1460469098,
        timeperiod_name: 'Every Ten year',
        sectorkey: 51,
        sector_name: 'Agriculture',
        sector_short_name: 'TZ_SEC_014',
        subsectorkey: 7995,
        subsector_name: 'Agriculture Engagement',
        indicator_name: 'Households engaged in agriculture, Number',
        indicator_metadata: null,
        tag: 0,
      },
      subgroup: { subgroupkey: 1429736, subgroupName: 'Maize' },
    },
  ];

  search(query: string): Observable<Dataset[]> {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return of([]);
    }

    return this.searchBackendCache(query).pipe(
      switchMap((datasets) =>
        datasets.length ? of(datasets) : this.searchLiveTisp(normalized),
      ),
      catchError(() => this.searchLiveTisp(normalized)),
    );
  }

  private searchBackendCache(query: string): Observable<Dataset[]> {
    return this.api
      .post<CachedTispSearchResponse>('/v1/search/tisp-cache/', { query })
      .pipe(
        map((response) => response.datasets ?? []),
        catchError(() => of([])),
      );
  }

  private searchLiveTisp(normalized: string): Observable<Dataset[]> {
    const knownLookup = this.findKnownDatavalueLookup(normalized);
    if (knownLookup) {
      return this.searchKnownDatavalue(knownLookup);
    }

    return forkJoin({
      census: this.searchCensus(normalized),
      indicators: this.searchIndicators(normalized),
    }).pipe(
      map(({ census, indicators }) =>
        dedupeDatasets([...census, ...indicators]).slice(0, 30),
      ),
      catchError(() => of([])),
    );
  }

  private searchKnownDatavalue(
    lookup: KnownTispDatavalueLookup,
  ): Observable<Dataset[]> {
    return this.getDatavalues(lookup.row, lookup.subgroup).pipe(
      map((values) =>
        values.length
          ? [this.mapFilterRow(lookup.row, lookup.subgroup, values)]
          : [],
      ),
      catchError(() => of([])),
    );
  }

  private findKnownDatavalueLookup(
    query: string,
  ): KnownTispDatavalueLookup | null {
    return (
      this.knownDatavalueLookups.find((lookup) =>
        lookup.matchTerms.every((term) => query.includes(term)),
      ) ?? null
    );
  }

  private searchCensus(query: string): Observable<Dataset[]> {
    const tokens = tokenize(query);
    const years = extractYears(query);

    return this.getCensusRows().pipe(
      map((rows) =>
        rows
          .filter((row) => this.matchesCensus(row, tokens, years, query))
          .slice(0, 20)
          .map((row) => this.mapCensusRow(row)),
      ),
    );
  }

  private searchIndicators(query: string): Observable<Dataset[]> {
    const tokens = tokenize(query);

    return this.getFilterRows().pipe(
      map((rows) =>
        rows
          .map((row) => ({
            row,
            score: this.indicatorMatchScore(row, tokens, query),
          }))
          .filter((match) => match.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 12)
          .map((match) => match.row),
      ),
      switchMap((rows) => {
        if (rows.length === 0) {
          return of([]);
        }
        return forkJoin(
          rows.map((row) =>
            this.getSubgroups(row.indicatorkey).pipe(
              switchMap((subgroups) => {
                const selectedSubgroups = this.selectSubgroups(row, subgroups);
                return forkJoin(
                  selectedSubgroups.map((subgroup) =>
                    this.getDatavalues(row, subgroup).pipe(
                      map((values) => ({
                        values: filterDatavaluesForQuery(values, query),
                        subgroup,
                      })),
                      filter(({ values }) => values.length > 0),
                      map(({ values, subgroup: selectedSubgroup }) =>
                        this.mapFilterRow(row, selectedSubgroup, values),
                      ),
                    ),
                  ),
                );
              }),
            ),
          ),
        ).pipe(map((groups) => groups.flat().slice(0, 20)));
      }),
    );
  }

  private getDatavalues(
    row: TispFilterPaneRow,
    subgroup: TispSubgroup | null,
  ): Observable<TispDatavalueRow[]> {
    const params = new URLSearchParams();
    params.set('tag', String(row.tag ?? 0));
    params.set('timeperiodkey', String(row.timeperiodkey));
    params.set('indicatorkey', String(row.indicatorkey));
    if (subgroup) {
      params.set('subgroupkey', String(subgroup.subgroupkey));
    }

    return this.http
      .get<unknown>(`${this.apiBaseUrl}/datavalue?${params}`)
      .pipe(
        map((values) =>
          Array.isArray(values)
            ? prioritizeDatavalues(values as TispDatavalueRow[]).slice(0, 12)
            : [],
        ),
        catchError(() => of([])),
      );
  }

  private getSubgroups(indicatorKey: number): Observable<TispSubgroup[]> {
    if (!this.subgroupCache.has(indicatorKey)) {
      this.subgroupCache.set(
        indicatorKey,
        this.http
          .get<TispSubgroupResponse>(
            `${this.apiBaseUrl}/subgroup/?indicatorkey=${indicatorKey}`,
          )
          .pipe(
            map((response) => this.mapSubgroupResponse(response)),
            catchError(() => of([])),
            shareReplay(1),
          ),
      );
    }
    return this.subgroupCache.get(indicatorKey)!;
  }

  private mapSubgroupResponse(response: TispSubgroupResponse): TispSubgroup[] {
    const options = Object.values(response.filter_options ?? {}).flat();
    return options
      .map((option) => {
        const subgroupkey = response.sub_group_map?.[`[${option.id}]`];
        if (!subgroupkey) {
          return null;
        }
        return {
          subgroupkey,
          subgroupName: option.label,
        };
      })
      .filter((subgroup): subgroup is TispSubgroup => subgroup !== null);
  }

  private selectSubgroups(
    row: TispFilterPaneRow,
    subgroups: TispSubgroup[],
  ): (TispSubgroup | null)[] {
    const knownSubgroups = this.knownSubgroups.get(row.indicatorkey) ?? [];
    const merged = [
      ...knownSubgroups,
      ...subgroups.filter(
        (subgroup) =>
          !knownSubgroups.some(
            (known) => known.subgroupkey === subgroup.subgroupkey,
          ),
      ),
    ];

    if (merged.length === 0) {
      return [null];
    }

    return merged.slice(0, 6);
  }

  private getCensusRows(): Observable<TispCensusRow[]> {
    this.censusRows$ ??= this.http
      .get<TispCensusRow[] | TispPaginatedResponse<TispCensusRow>>(
        `${this.apiBaseUrl}/census/dmdata/`,
      )
      .pipe(
        map((response) =>
          Array.isArray(response)
            ? response
            : (response.results ?? response.data ?? []),
        ),
        catchError(() => of([])),
        shareReplay(1),
      );
    return this.censusRows$;
  }

  private getFilterRows(): Observable<TispFilterPaneRow[]> {
    this.filterRows$ ??= this.http
      .get<TispFilterPaneRow[]>(`${this.apiBaseUrl}/filterpanedim_no_subgroup`)
      .pipe(
        catchError(() => of([])),
        shareReplay(1),
      );
    return this.filterRows$;
  }

  private matchesCensus(
    row: TispCensusRow,
    tokens: string[],
    years: number[],
    query: string,
  ): boolean {
    const haystack = [
      row.indicator_name,
      row.area_name,
      row.area_code,
      row.area_level,
      row.time_name,
      'census',
      'population',
      'demography',
      'tisp',
    ]
      .join(' ')
      .toLowerCase();

    const matchesText = tokens.some((token) =>
      new RegExp(`(?:^|\\s)${this.escapeRegExp(token)}(?:$|\\s)`).test(
        haystack,
      ),
    );
    const matchesYear =
      years.length === 0 ||
      years.some((year) => row.time_name.includes(String(year)));
    const requestedAreas = this.requestedAreaTerms(query);
    const matchesArea =
      requestedAreas.length === 0 ||
      requestedAreas.some((area) => this.matchesArea(row, area));

    return matchesText && matchesYear && matchesArea;
  }

  private requestedAreaTerms(query: string): string[] {
    const areas = [
      'dar es salaam',
      'tanga city council',
      'tanga mjini',
      'tanga city',
      'tanga cc',
      'tanga',
      'tanzania',
      'mainland',
      'zanzibar',
      'arusha',
      'dodoma',
      'mwanza',
      'mbeya',
      'morogoro',
    ];
    const normalized = query.toLowerCase();
    const matched = areas.filter((area) =>
      new RegExp(`(?:^|\\s)${this.escapeRegExp(area)}(?:$|\\s)`).test(
        normalized,
      ),
    );
    return matched.filter(
      (area) =>
        !matched.some(
          (longer) => longer !== area && longer.startsWith(`${area} `),
        ),
    );
  }

  private matchesArea(row: TispCensusRow, requestedArea: string): boolean {
    const areaName = row.area_name.trim().toLowerCase();
    const areaCode = row.area_code.trim().toLowerCase();
    if (requestedArea === 'tanga cc') {
      return [
        'tanga cc',
        'tanga city council',
        'tanga city',
        'tanga mjini',
        'tanga municipal',
      ].includes(areaName);
    }
    if (
      requestedArea === 'tanga city council' ||
      requestedArea === 'tanga mjini' ||
      requestedArea === 'tanga city'
    ) {
      return [
        'tanga cc',
        'tanga city council',
        'tanga city',
        'tanga mjini',
        'tanga municipal',
      ].includes(areaName);
    }
    return areaName === requestedArea || areaCode === requestedArea;
  }

  private escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private indicatorMatchScore(
    row: TispFilterPaneRow,
    tokens: string[],
    query: string,
  ): number {
    const normalizedQuery = query.toLowerCase();
    const normalizedIndicator = row.indicator_name.toLowerCase();
    const haystack = [
      row.indicator_name,
      row.indicator_metadata ?? '',
      row.sector_name,
      row.subsector_name,
      row.timeperiod_name,
      'map',
      'services',
      'sensa',
      'tisp',
    ]
      .join(' ')
      .toLowerCase();

    let score = 0;
    const aliases: Record<string, string[]> = {
      cpi: ['consumer', 'price', 'index'],
      gdp: ['gross', 'domestic', 'product'],
      visitors: ['visitor'],
      enrollment: ['enrolment'],
      students: ['student'],
      households: ['household'],
      industries: ['industry'],
      licence: ['license'],
    };
    const meaningfulTokens = tokens
      .filter((token) => token !== 'number')
      .flatMap((token) => [token, ...(aliases[token] ?? [])]);

    if (
      normalizedQuery.length > 8 &&
      (normalizedIndicator.includes(normalizedQuery) ||
        normalizedQuery.includes(normalizedIndicator))
    ) {
      score += 120;
    }

    for (const token of meaningfulTokens) {
      if (normalizedIndicator.includes(token)) {
        score += 18;
      } else if (haystack.includes(token)) {
        score += 8;
      }
    }

    if (tokens.includes('number') && normalizedIndicator.includes('number')) {
      score += 5;
    }

    return score;
  }

  private mapCensusRow(row: TispCensusRow): Dataset {
    return toCensusDataset(row, this.sourceBaseUrl);
  }

  private mapFilterRow(
    row: TispFilterPaneRow,
    subgroup: TispSubgroup | null,
    values: TispDatavalueRow[],
  ): Dataset {
    const indicator = cleanTitle(row.indicator_name);
    const subgroupName = subgroup ? cleanTitle(subgroup.subgroupName) : '';
    const topic = inferTopic(
      `${row.sector_name} ${row.subsector_name} ${row.indicator_name}`,
    );
    const sourceUrl = new URL(`${this.sourceBaseUrl}/datavalue`);
    sourceUrl.searchParams.set('tag', String(row.tag ?? 0));
    sourceUrl.searchParams.set('timeperiodkey', String(row.timeperiodkey));
    sourceUrl.searchParams.set('indicatorkey', String(row.indicatorkey));
    if (subgroup) {
      sourceUrl.searchParams.set('subgroupkey', String(subgroup.subgroupkey));
    }

    const dataSummary = summarizeDatavalues(values);

    return {
      id: `external-tisp-indicator-${row.indicatorkey}-${row.timeperiodkey}-${subgroup?.subgroupkey ?? 'all'}`,
      title: subgroupName ? `${indicator} (${subgroupName})` : indicator,
      description: dataSummary
        ? `${row.sector_name} / ${row.subsector_name}. ${dataSummary}`
        : `${row.sector_name} / ${row.subsector_name}. Available from the TISP map and Sensa services APIs with ${row.timeperiod_name.toLowerCase()} time filters.`,
      topicSlug: topic.slug,
      topicName: topic.name,
      format: 'JSON',
      frequency: toFrequency(row.timeperiod_name),
      region: row.tag === 2 ? 'Zanzibar' : 'National',
      keywords: [
        'TISP',
        'Sensa',
        'map',
        'services',
        row.sector_name,
        row.subsector_name,
        row.indicator_name,
        subgroupName,
        row.timeperiod_name,
      ].filter(Boolean),
      publisher: 'National Bureau of Statistics',
      updatedAt: '2026-07-02',
      recordCount: values.length,
      license: 'Official NBS public data',
      sourceUrl: sourceUrl.toString(),
      dataSummary,
    };
  }
}
