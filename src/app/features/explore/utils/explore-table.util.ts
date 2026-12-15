import { RegionalValue } from '@app/features/explore/models/explore.model';
import { GeoGrain } from '@app/shared/geo/census-geo.util';

export interface ExploreTableCard {
  key: string;
  label: string;
  value: number;
}

export function exploreDisplayGrain(
  loading: boolean,
  loadedGrain: GeoGrain,
  frameGrain: GeoGrain,
): GeoGrain {
  if (loading || loadedGrain === 'overview') {
    return frameGrain;
  }
  return loadedGrain;
}

export function exploreTablePlaces(input: {
  census: boolean;
  overview: boolean;
  cards: ExploreTableCard[];
  places: RegionalValue[];
  regional: RegionalValue[];
}): RegionalValue[] {
  if (input.census && input.overview) {
    return input.cards.map((card) => ({
      region: card.label,
      value: card.value,
      key: card.key,
    }));
  }
  if (input.census) {
    return input.places;
  }
  return input.regional;
}

export function exploreCsvFile(
  indicatorId: string,
  grain: string,
  measure: string,
  rows: RegionalValue[],
): { filename: string; text: string } {
  const header = `Place,${measure}`;
  const lines = rows.map((row) => {
    const name = `"${row.region.replaceAll('"', '""')}"`;
    return `${name},${row.value}`;
  });
  return {
    filename: `${indicatorId}-${grain}.csv`,
    text: [header, ...lines].join('\n'),
  };
}
