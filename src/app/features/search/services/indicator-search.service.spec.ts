import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { Dataset } from '@app/features/datasets';
import { IndicatorSearchService } from '@app/features/search/services/indicator-search.service';

describe('IndicatorSearchService', () => {
  let service: IndicatorSearchService;
  let api: jasmine.SpyObj<ApiService>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', ['post']);
    TestBed.configureTestingModule({
      providers: [
        IndicatorSearchService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ApiService, useValue: api },
      ],
    });

    service = TestBed.inject(IndicatorSearchService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('returns agriculture engagement values from the backend TISP cache', (done) => {
    const dataset: Dataset = {
      id: 'external-tisp-db-189000-1460469098-1429736',
      title: 'Households engaged in agriculture, Number (Maize)',
      description:
        'Agriculture / Agriculture Engagement. Households engaged in agriculture, Number for Maize in Tanzania was 5,404,117 in 2012.',
      topicSlug: 'agriculture',
      topicName: 'Agriculture',
      format: 'JSON',
      frequency: 'Annual',
      region: 'National',
      keywords: ['TISP', 'NBS', 'Agriculture', 'Maize'],
      publisher: 'National Bureau of Statistics',
      updatedAt: '2026-07-02',
      recordCount: 1,
      license: 'Official NBS public data',
      sourceUrl:
        'https://tisp.nbs.go.tz:8000/datavalue?tag=0&timeperiodkey=1460469098&indicatorkey=189000&subgroupkey=1429736',
      dataSummary:
        'Households engaged in agriculture, Number for Maize in Tanzania was 5,404,117 in 2012.',
    };
    api.post.and.returnValue(of({ datasets: [dataset] }));

    service
      .search('Households engaged in agriculture, Number')
      .subscribe((results) => {
        expect(api.post).toHaveBeenCalledWith('/v1/search/tisp-cache/', {
          query: 'Households engaged in agriculture, Number',
        });
        expect(results[0]?.dataSummary).toContain(
          'Households engaged in agriculture, Number for Maize in Tanzania was 5,404,117 in 2012.',
        );
        done();
      });
  });

  it('returns nothing for a blank query', () => {
    const seen = { results: [{ id: 'placeholder' } as Dataset] };
    service.search('   ').subscribe((value) => {
      seen.results = value;
    });
    expect(seen.results).toEqual([]);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('searches live census rows when the cache is empty', () => {
    api.post.and.returnValue(of({ datasets: [] }));
    let titles: string[] = [];
    service.search('population dar es salaam 2022').subscribe((results) => {
      titles = results.map((item) => item.title);
    });

    httpMock
      .expectOne('/tisp-api/census/dmdata/')
      .flush([
        censusRow('Population size', 'Dar es Salaam', '7', '2022'),
        censusRow('Population size', 'Arusha', '2', '2012'),
      ]);
    httpMock.expectOne('/tisp-api/filterpanedim_no_subgroup').flush([]);

    expect(
      titles.some((title) => title.toLowerCase().includes('dar es salaam')),
    ).toBeTrue();
    expect(
      titles.some((title) => title.toLowerCase().includes('arusha')),
    ).toBeFalse();
  });

  it('returns an empty list when both live sources fail', () => {
    api.post.and.returnValue(throwError(() => new Error('offline')));
    const seen = { results: [{ id: 'placeholder' } as Dataset] };
    service.search('population').subscribe((value) => {
      seen.results = value;
    });

    httpMock
      .expectOne('/tisp-api/census/dmdata/')
      .flush('down', { status: 500, statusText: 'Server Error' });
    httpMock
      .expectOne('/tisp-api/filterpanedim_no_subgroup')
      .flush('down', { status: 500, statusText: 'Server Error' });

    expect(seen.results).toEqual([]);
  });

  it('uses the known agriculture lookup when the cache has no datasets', () => {
    api.post.and.returnValue(of({}));
    let count = -1;
    service.search('households engaged in agriculture').subscribe((results) => {
      count = results.length;
    });

    const request = httpMock.expectOne((candidate) =>
      candidate.url.startsWith('/tisp-api/datavalue?'),
    );
    expect(request.request.url).toContain('indicatorkey=189000');
    request.flush([
      {
        data_value: 5404117,
        area_name: 'Tanzania',
        time_name: '2012',
        indicator_name: 'Households engaged in agriculture, Number',
      },
    ]);
    expect(count).toBe(1);

    count = -1;
    service.search('households engaged in agriculture').subscribe((results) => {
      count = results.length;
    });
    httpMock
      .expectOne((candidate) =>
        candidate.url.startsWith('/tisp-api/datavalue?'),
      )
      .flush({ unexpected: true });
    expect(count).toBe(0);
  });

  it('maps a matching indicator through its subgroup', () => {
    api.post.and.returnValue(of({ datasets: [] }));
    let count = 0;
    service.search('visitor arrivals').subscribe((results) => {
      count = results.length;
    });

    httpMock.expectOne('/tisp-api/census/dmdata/').flush([]);
    httpMock.expectOne('/tisp-api/filterpanedim_no_subgroup').flush([
      {
        indicatorkey: 10,
        timeperiodkey: 2,
        timeperiod_name: 'Annual',
        sectorkey: 1,
        sector_name: 'Tourism',
        subsectorkey: 2,
        subsector_name: 'Arrivals',
        indicator_name: 'Visitor arrivals',
        tag: 0,
      },
    ]);
    httpMock.expectOne('/tisp-api/subgroup/?indicatorkey=10').flush({
      filter_options: { group: [{ id: 5, label: 'Total' }] },
      sub_group_map: { '[5]': 99 },
    });
    httpMock
      .expectOne((candidate) =>
        candidate.url.startsWith('/tisp-api/datavalue?'),
      )
      .flush([
        {
          data_value: 12,
          area_name: 'Tanzania',
          time_name: '2022',
          indicator_name: 'Visitor arrivals',
        },
      ]);

    expect(count).toBe(1);
  });
});

function censusRow(
  indicator: string,
  area: string,
  code: string,
  year: string,
): {
  data_value: number;
  area_name: string;
  area_code: string;
  area_level: string;
  area_tag: number;
  time_name: string;
  parent_code: string | null;
  indicator_name: string;
} {
  return {
    data_value: 100,
    area_name: area,
    area_code: code,
    area_level: 'LVL3',
    area_tag: 1,
    time_name: year,
    parent_code: null,
    indicator_name: indicator,
  };
}
