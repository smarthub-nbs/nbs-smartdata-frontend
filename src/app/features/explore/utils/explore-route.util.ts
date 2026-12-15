import { ExploreIndicator } from '@app/features/explore/models/explore.model';
import { GeoFrame, serializeFrame } from '@app/shared/geo/census-geo.util';

export interface ExploreRouteInput {
  requestedId: string | null;
  known: ExploreIndicator | undefined;
  fromCatalog: boolean;
  catalogReady: boolean;
  catalog: ExploreIndicator[];
  defaultId: string;
  current: ExploreIndicator | undefined;
}

export interface ExploreRouteAction {
  indicatorId: string;
  replaceOverview: boolean;
  readFrame: boolean;
}

export function exploreRouteAction(
  input: ExploreRouteInput,
): ExploreRouteAction | null {
  if (input.known) {
    return {
      indicatorId: input.known.id,
      replaceOverview: false,
      readFrame: input.known.kind === 'census-geo',
    };
  }

  if (input.fromCatalog && input.catalogReady) {
    const byTopic = input.requestedId
      ? input.catalog.find((item) => item.topicSlug === input.requestedId)
      : undefined;
    const fallbackId = byTopic?.id ?? input.defaultId;
    if (!fallbackId) {
      return null;
    }
    return {
      indicatorId: fallbackId,
      replaceOverview: true,
      readFrame: false,
    };
  }

  if (!input.current) {
    return null;
  }

  return {
    indicatorId: input.current.id,
    replaceOverview: false,
    readFrame: input.current.kind === 'census-geo',
  };
}

export function exploreQueryParams(
  indicatorId: string,
  census: boolean,
  frame: GeoFrame,
): { indicator: string | null; area: string | null; place: string | null } {
  const serialized = census
    ? serializeFrame(frame)
    : { area: null, place: null };
  return {
    indicator: indicatorId || null,
    area: census ? serialized.area : null,
    place: census ? serialized.place : null,
  };
}
