import { Observable } from 'rxjs';
import {
  ExploreIndicator,
  RegionalValue,
} from '@app/features/explore/models/explore.model';
import { GeoChartQuery } from '@app/shared/geo/census-geo.util';

export interface IndicatorAdapter {
  list(): Observable<ExploreIndicator[]>;
  loadFigure(indicator: ExploreIndicator): Observable<ExploreIndicator | null>;
  getPlaces(fileId: string, query: GeoChartQuery): Observable<RegionalValue[]>;
}
