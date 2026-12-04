import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { IndicatorAdapter } from '@app/features/explore/adapters/indicator-adapter.interface';
import { MOCK_INDICATORS } from '@app/features/explore/data/mock-indicators';
import {
  ExploreIndicator,
  RegionalValue,
} from '@app/features/explore/models/explore.model';
import { GeoChartQuery } from '@app/shared/geo/census-geo.util';

@Injectable()
export class MockIndicatorAdapter implements IndicatorAdapter {
  list(): Observable<ExploreIndicator[]> {
    return of(structuredClone(MOCK_INDICATORS));
  }

  loadFigure(indicator: ExploreIndicator): Observable<ExploreIndicator | null> {
    return of(structuredClone(indicator));
  }

  getPlaces(
    _fileId: string,
    _query: GeoChartQuery,
  ): Observable<RegionalValue[]> {
    return of([]);
  }
}
