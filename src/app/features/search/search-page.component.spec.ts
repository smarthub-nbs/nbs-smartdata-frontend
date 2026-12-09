import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject, throwError } from 'rxjs';
import { DatasetService } from '@app/features/datasets';
import { SmartSearchResponse } from '@app/features/search/models/smart-search.model';
import { SearchPageComponent } from '@app/features/search/search-page.component';
import { SmartSearchService } from '@app/features/search/services/smart-search.service';

function response(query: string, id: string): SmartSearchResponse {
  return {
    query,
    answer: query,
    answerFacts: [],
    usedAi: false,
    aiModel: null,
    interpretation: '',
    results: [
      {
        dataset: {
          id,
          title: id,
          description: '',
          topicSlug: 'economy',
          topicName: 'Economy',
          format: 'JSON',
          frequency: 'Annual',
          region: 'National',
          keywords: [],
          publisher: 'NBS',
          updatedAt: '2026-01-01',
          recordCount: 0,
          license: '',
        },
        relevanceScore: 40,
        matchReason: 'Semantic match',
      },
    ],
    suggestedIndicators: [],
    censusAvailability: 'ready',
    censusFailure: 'none',
  };
}

interface SearchPageView {
  response(): SmartSearchResponse | null;
  searchError(): string | null;
}

describe('SearchPageComponent', () => {
  let router: Router;
  let smartSearch: jasmine.SpyObj<SmartSearchService>;

  beforeEach(() => {
    smartSearch = jasmine.createSpyObj('SmartSearchService', ['smartSearch']);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'search', component: SearchPageComponent }]),
        { provide: SmartSearchService, useValue: smartSearch },
        {
          provide: DatasetService,
          useValue: { ensureCatalogLoaded: () => undefined },
        },
      ],
    });
    TestBed.overrideComponent(SearchPageComponent, {
      set: { imports: [], template: '' },
    });

    router = TestBed.inject(Router);
  });

  it('ignores a slower search that finishes after a newer one', async () => {
    const first = new Subject<SmartSearchResponse>();
    const second = new Subject<SmartSearchResponse>();
    smartSearch.smartSearch.and.returnValues(
      first.asObservable(),
      second.asObservable(),
    );

    const fixture = TestBed.createComponent(SearchPageComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/search?q=alpha');
    await router.navigateByUrl('/search?q=beta');
    second.next(response('beta', 'beta-dataset'));
    first.next(response('alpha', 'alpha-dataset'));
    fixture.detectChanges();

    const view = fixture.componentInstance as unknown as SearchPageView;
    expect(view.response()?.results[0]?.dataset.id).toBe('beta-dataset');
    expect(smartSearch.smartSearch).toHaveBeenCalledTimes(2);
  });

  it('shows the existing error state when search fails', async () => {
    smartSearch.smartSearch.and.returnValue(
      throwError(() => new Error('search down')),
    );

    const fixture = TestBed.createComponent(SearchPageComponent);
    fixture.detectChanges();
    await router.navigateByUrl('/search?q=alpha');
    fixture.detectChanges();

    const view = fixture.componentInstance as unknown as SearchPageView;
    expect(view.searchError()).toBe('search down');
    expect(view.response()).toBeNull();
  });
});
