import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';
import { Dataset } from '@app/features/datasets';
import { environment } from '@env/environment';
import { IndicatorSearchService } from '@app/features/search/services/indicator-search.service';

describe('IndicatorSearchService', () => {
  let service: IndicatorSearchService;
  let api: jasmine.SpyObj<ApiService>;
  let httpMock: HttpTestingController;

  const dataset: Dataset = {
    id: 'external-tisp-census-population-tz-2022',
    title: 'Population size in Tanzania (2022)',
    description: 'Cached census figure.',
    topicSlug: 'population',
    topicName: 'Population',
    format: 'JSON',
    frequency: 'Annual',
    region: 'National',
    keywords: ['census', 'population'],
    publisher: 'National Bureau of Statistics',
    updatedAt: '2026-07-02',
    recordCount: 1,
    license: 'Official NBS public data',
    dataSummary: 'Population size in Tanzania was 61,741,120 in 2022.',
  };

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

  it('returns census results from a populated cache', (done) => {
    api.post.and.returnValue(of({ datasets: [dataset] }));

    service.search('population Tanzania 2022').subscribe((outcome) => {
      expect(api.post).toHaveBeenCalledWith('/v1/search/tisp-cache/', {
        query: 'population Tanzania 2022',
      });
      expect(outcome.availability).toBe('ready');
      expect(outcome.failure).toBe('none');
      expect(outcome.datasets[0]?.dataSummary).toContain('61,741,120');
      httpMock.expectNone((request) => request.url.includes('/tisp-api'));
      done();
    });
  });

  it('returns nothing for a blank query', () => {
    let availability = '';
    service.search('   ').subscribe((outcome) => {
      availability = outcome.availability;
    });
    expect(availability).toBe('ready');
    expect(api.post).not.toHaveBeenCalled();
    httpMock.expectNone((request) => request.url.includes('/tisp-api'));
  });

  it('marks an empty cache as having no census figures', (done) => {
    api.post.and.returnValue(of({ datasets: [] }));

    service.search('population').subscribe((outcome) => {
      expect(outcome.datasets).toEqual([]);
      expect(outcome.availability).toBe('empty');
      expect(outcome.failure).toBe('none');
      httpMock.expectNone((request) => request.url.includes('/tisp-api'));
      done();
    });
  });

  it('marks an HTTP 500 as a server failure', (done) => {
    api.post.and.returnValue(throwError(() => new ApiError('cache down', 500)));

    service.search('population').subscribe((outcome) => {
      expect(outcome.datasets).toEqual([]);
      expect(outcome.availability).toBe('unavailable');
      expect(outcome.failure).toBe('server');
      httpMock.expectNone((request) => request.url.includes('/tisp-api'));
      done();
    });
  });

  it('marks a network interruption as a network failure', (done) => {
    api.post.and.returnValue(throwError(() => new ApiError('offline', 0)));

    service.search('population').subscribe((outcome) => {
      expect(outcome.availability).toBe('unavailable');
      expect(outcome.failure).toBe('network');
      httpMock.expectNone((request) => request.url.includes('/tisp-api'));
      done();
    });
  });

  it('does not request /tisp-api from the production configuration', () => {
    expect(environment.production).toBeTrue();
    expect(environment.apiBaseUrl).not.toContain('/tisp-api');
    api.post.and.returnValue(of({ datasets: [] }));

    service.search('population dar es salaam 2022').subscribe();

    httpMock.expectNone((request) => request.url.includes('/tisp-api'));
  });
});
