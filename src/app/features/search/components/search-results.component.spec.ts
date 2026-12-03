import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Dataset } from '@app/features/datasets';
import { SearchResultsComponent } from '@app/features/search/components/search-results.component';
import { SmartSearchResponse } from '@app/features/search/models/smart-search.model';
import { SmartSearchService } from '@app/features/search/services/smart-search.service';

const catalogDataset: Dataset = {
  id: 'gdp-national-accounts',
  title: 'Gross Domestic Product',
  description: 'Quarterly GDP.',
  topicSlug: 'economy',
  topicName: 'Economy',
  format: 'JSON',
  frequency: 'Quarterly',
  region: 'National',
  keywords: ['gdp'],
  publisher: 'NBS',
  updatedAt: '2025-02-10',
  recordCount: 100,
  license: 'Open',
};

function response(patch: Partial<SmartSearchResponse>): SmartSearchResponse {
  return {
    query: 'population',
    answer: 'Closest catalog match.',
    answerFacts: [],
    usedAi: false,
    aiModel: null,
    interpretation: 'Searching across all national statistics metadata.',
    results: [
      {
        dataset: catalogDataset,
        relevanceScore: 40,
        matchReason: 'Topic: Economy',
      },
    ],
    suggestedIndicators: [],
    censusAvailability: 'ready',
    censusFailure: 'none',
    ...patch,
  };
}

describe('SearchResultsComponent census state', () => {
  let fixture: ComponentFixture<SearchResultsComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SearchResultsComponent],
      providers: [
        provideRouter([]),
        {
          provide: SmartSearchService,
          useValue: { getRecommendations: () => [] },
        },
      ],
    });
    fixture = TestBed.createComponent(SearchResultsComponent);
  });

  it('shows catalog results when the census cache is empty', () => {
    fixture.componentRef.setInput(
      'response',
      response({ censusAvailability: 'empty' }),
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Census data unavailable');
    expect(text).toContain('The census cache has no figures for this search.');
    expect(text).toContain('Gross Domestic Product');
    expect(text).not.toContain('No datasets found');
  });

  it('shows a server failure without hiding catalog results', () => {
    fixture.componentRef.setInput(
      'response',
      response({ censusAvailability: 'unavailable', censusFailure: 'server' }),
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Census figures could not be loaded.');
    expect(text).toContain('Gross Domestic Product');
  });

  it('shows a network failure without hiding catalog results', () => {
    fixture.componentRef.setInput(
      'response',
      response({
        censusAvailability: 'unavailable',
        censusFailure: 'network',
      }),
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Census figures could not be reached.');
    expect(text).toContain('Gross Domestic Product');
  });

  it('labels a generated answer and keeps the official source link', () => {
    fixture.componentRef.setInput(
      'response',
      response({
        usedAi: true,
        aiModel: 'test-model',
        answer: 'A generated summary.',
        results: [
          {
            dataset: {
              ...catalogDataset,
              sourceUrl: 'https://nbs.go.tz/gdp',
            },
            relevanceScore: 40,
            matchReason: 'Topic: Economy',
          },
        ],
      }),
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Generated explanation');
    expect(text).toContain('Not an official statistical release.');
    expect(text).toContain('Retrieved records');
    expect(text).not.toContain('Official sources');
    expect(text).toContain('Gross Domestic Product');
    expect(text).not.toContain('% match');
  });

  it('keeps a retrieved answer distinct from a generated explanation', () => {
    fixture.componentRef.setInput('response', response({ usedAi: false }));
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Answer');
    expect(text).not.toContain('Generated explanation');
  });

  it('keeps a genuinely empty search distinct from a census failure', () => {
    fixture.componentRef.setInput(
      'response',
      response({
        results: [],
        censusAvailability: 'ready',
        censusFailure: 'none',
      }),
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('No datasets found');
    expect(text).not.toContain('Census data unavailable');
  });

  it('filters the results already returned', () => {
    fixture.componentRef.setInput(
      'response',
      response({
        results: [
          {
            dataset: catalogDataset,
            relevanceScore: 40,
            matchReason: 'Topic: Economy',
          },
          {
            dataset: {
              ...catalogDataset,
              id: 'pop-2022',
              title: 'Population census',
              topicSlug: 'population',
              topicName: 'Population',
              region: 'Dodoma',
              year: 2022,
            },
            relevanceScore: 30,
            matchReason: 'Matched your search',
          },
        ],
      }),
    );
    fixture.detectChanges();

    const topic = fixture.nativeElement.querySelector(
      'select',
    ) as HTMLSelectElement;
    topic.value = 'population';
    topic.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Population census');
    expect(text).not.toContain('Gross Domestic Product');
    expect(text).toContain('1 of 2 results');
  });
});
