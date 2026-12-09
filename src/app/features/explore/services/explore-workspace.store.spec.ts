import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { ExploreIndicator } from '@app/features/explore/models/explore.model';
import { ExploreDataService } from '@app/features/explore/services/explore-data.service';
import { ExploreWorkspaceStore } from '@app/features/explore/services/explore-workspace.store';
import { successState } from '@app/shared/models/async-state.model';

@Component({
  template: '',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ExploreHostComponent {}

const population: ExploreIndicator = {
  id: 'pop-2022',
  name: 'Population size (2022)',
  unit: 'data_value',
  description: 'Usual residents',
  topicSlug: 'population',
  kind: 'census-geo',
  fileId: 'file-pop',
  yField: 'data_value',
  overview: [],
  timeSeries: [],
  regional: [],
};

const housing: ExploreIndicator = {
  ...population,
  id: 'housing-2022',
  name: 'Housing units (2022)',
  fileId: 'file-housing',
};

describe('ExploreWorkspaceStore', () => {
  function setup(indicators: ExploreIndicator[]) {
    const items = signal(indicators);
    const exploreData = {
      allIndicators: items.asReadonly(),
      catalogLoadState: signal(successState(indicators)).asReadonly(),
      getIndicator: (id: string) => items().find((item) => item.id === id),
      getDefaultIndicatorId: () => items()[0]?.id ?? '',
      getPlaces: jasmine.createSpy('getPlaces').and.returnValue(
        of([
          { region: 'Dodoma', value: 3000, key: '01' },
          { region: 'Arusha', value: 2000, key: '02' },
        ]),
      ),
      getCensusPlaces: jasmine
        .createSpy('getCensusPlaces')
        .and.returnValue(of({ rows: [], grain: 'region' as const })),
      refreshIndicators: jasmine.createSpy('refreshIndicators'),
    };

    TestBed.configureTestingModule({
      providers: [
        ExploreWorkspaceStore,
        provideRouter([{ path: '', component: ExploreHostComponent }]),
        { provide: ExploreDataService, useValue: exploreData },
      ],
    });

    const router = TestBed.inject(Router);
    router.initialNavigation();
    const store = TestBed.inject(ExploreWorkspaceStore);
    return { store, router };
  }

  it('keeps the workspace empty when the indicator list is empty', async () => {
    const { store } = setup([]);
    await Promise.resolve();

    expect(store.selectedId()).toBe('');
    expect(store.selectedIndicator()).toBeUndefined();
    expect(store.indicatorGroups()).toEqual([]);
  });

  it('selects the indicator requested in the query', async () => {
    const { store, router } = setup([population, housing]);
    await Promise.resolve();

    await router.navigate([], { queryParams: { indicator: housing.id } });
    await Promise.resolve();

    expect(store.selectedId()).toBe(housing.id);
    expect(store.selectedIndicator()?.name).toBe('Housing units (2022)');
  });

  it('changes the region when a listed region is chosen', fakeAsync(() => {
    const { store } = setup([population]);
    tick();

    expect(store.regionOptions().map((region) => region.key)).toContain('01');

    store.onRegionChange('01');

    expect(store.regionKey()).toBe('01');
  }));
});
