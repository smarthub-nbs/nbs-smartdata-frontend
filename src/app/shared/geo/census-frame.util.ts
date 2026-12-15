import { displayAreaName } from '@app/shared/geo/census-label.util';
import {
  AreaFilterValue,
  GeoFrame,
  GeoGrain,
  GeoMacro,
  GeoPlace,
  ISLAND_PARENT_CODE,
  MAINLAND_PARENT_CODE,
  NATIONAL_AREA_CODE,
  NEXT_GRAIN,
  OVERVIEW_FRAME,
} from '@app/shared/geo/census-geo.model';

export function currentPlace(frame: GeoFrame): GeoPlace {
  return (
    frame.path[frame.path.length - 1] ?? {
      key: NATIONAL_AREA_CODE,
      label: 'Tanzania',
    }
  );
}

export function childGrainForAreaCode(areaCode: string): GeoGrain {
  const code = areaCode.trim();
  if (code === NATIONAL_AREA_CODE) {
    return 'region';
  }
  if (code === MAINLAND_PARENT_CODE || code === ISLAND_PARENT_CODE) {
    return 'region';
  }
  if (code.length <= 2) {
    return 'council';
  }
  if (code.length <= 5) {
    return 'division';
  }
  return 'locality';
}

export function skipEmptyDivision(frame: GeoFrame): GeoFrame {
  if (frame.grain !== 'division') {
    return frame;
  }
  return { ...frame, grain: 'locality' };
}

export function isIslandRegionCode(areaCode: string): boolean {
  const numeric = Number(areaCode.trim());
  return Number.isFinite(numeric) && numeric >= 51;
}

export function drillInto(frame: GeoFrame, clicked: GeoPlace): GeoFrame {
  const labelled: GeoPlace = {
    key: clicked.key,
    label: displayAreaName(clicked.label, clicked.key),
  };

  if (frame.grain === 'overview') {
    const tanzania = frame.path[0] ?? OVERVIEW_FRAME.path[0];
    if (clicked.key === MAINLAND_PARENT_CODE) {
      return {
        grain: 'region',
        path: [tanzania, labelled],
        macro: 'mainland',
      };
    }
    if (clicked.key === ISLAND_PARENT_CODE) {
      return {
        grain: 'region',
        path: [tanzania, labelled],
        macro: 'island',
      };
    }
    return {
      grain: 'region',
      path: [tanzania],
      macro: 'all',
    };
  }

  const next = NEXT_GRAIN[frame.grain];
  if (!next) {
    return frame;
  }
  let macro = frame.macro;
  if (frame.grain === 'region' && macro === 'all') {
    macro = isIslandRegionCode(clicked.key) ? 'island' : 'mainland';
  }
  return {
    grain: next,
    path: [...frame.path, labelled],
    macro,
  };
}

export function frameForMacro(macro: GeoMacro): GeoFrame {
  const tanzania = OVERVIEW_FRAME.path[0];
  if (macro === 'mainland') {
    return {
      grain: 'region',
      path: [tanzania, { key: MAINLAND_PARENT_CODE, label: 'Mainland' }],
      macro,
    };
  }
  if (macro === 'island') {
    return {
      grain: 'region',
      path: [tanzania, { key: ISLAND_PARENT_CODE, label: 'Island (Zanzibar)' }],
      macro,
    };
  }
  return {
    grain: 'region',
    path: [tanzania],
    macro: 'all',
  };
}

export function areaFilterValue(frame: GeoFrame): AreaFilterValue {
  if (frame.grain === 'overview') {
    return 'national';
  }
  if (frame.macro === 'mainland') {
    return 'mainland';
  }
  if (frame.macro === 'island') {
    return 'island';
  }
  return 'all';
}

export function frameFromAreaFilter(value: AreaFilterValue): GeoFrame {
  if (value === 'national') {
    return OVERVIEW_FRAME;
  }
  if (value === 'mainland') {
    return frameForMacro('mainland');
  }
  if (value === 'island') {
    return frameForMacro('island');
  }
  return frameForMacro('all');
}

export function selectedRegionKey(frame: GeoFrame): string {
  const region = frame.path.find(
    (place) =>
      place.key !== NATIONAL_AREA_CODE &&
      place.key !== MAINLAND_PARENT_CODE &&
      place.key !== ISLAND_PARENT_CODE &&
      place.key.length <= 2,
  );
  return region?.key ?? '';
}

export function frameForRegion(region: GeoPlace, macro: GeoMacro): GeoFrame {
  let scope = macro;
  if (macro === 'all' && isIslandRegionCode(region.key)) {
    scope = 'island';
  }
  return drillInto(frameForMacro(scope), region);
}

export function regionsForMacro(
  regions: GeoPlace[],
  macro: GeoMacro,
): GeoPlace[] {
  if (macro === 'mainland') {
    return regions.filter((region) => !isIslandRegionCode(region.key));
  }
  if (macro === 'island') {
    return regions.filter((region) => isIslandRegionCode(region.key));
  }
  return regions;
}

export function canDrillGrain(grain: GeoGrain): boolean {
  return NEXT_GRAIN[grain] !== null;
}

export function serializeFrame(frame: GeoFrame): {
  area: AreaFilterValue;
  place: string | null;
} {
  const area = areaFilterValue(frame);
  const segments = frame.path
    .filter(
      (place) =>
        place.key !== NATIONAL_AREA_CODE &&
        place.key !== MAINLAND_PARENT_CODE &&
        place.key !== ISLAND_PARENT_CODE,
    )
    .map((place) => `${place.key}:${place.label}`);
  return { area, place: segments.length > 0 ? segments.join('/') : null };
}

export function parseFrame(
  areaRaw: string | null,
  placeRaw: string | null,
): GeoFrame {
  const area = parseAreaParam(areaRaw, placeRaw);

  if (area === 'national' && !placeRaw) {
    return OVERVIEW_FRAME;
  }

  let frame = frameFromAreaFilter(area === 'national' ? 'all' : area);
  if (!placeRaw) {
    return frame;
  }

  for (const segment of placeRaw.split('/')) {
    if (!segment) {
      continue;
    }
    const splitAt = segment.indexOf(':');
    const key = splitAt === -1 ? segment : segment.slice(0, splitAt);
    const label = splitAt === -1 ? segment : segment.slice(splitAt + 1);
    if (!key) {
      continue;
    }
    frame = drillInto(frame, { key, label });
  }
  return frame;
}

function parseAreaParam(
  areaRaw: string | null,
  placeRaw: string | null,
): AreaFilterValue {
  if (
    areaRaw === 'all' ||
    areaRaw === 'mainland' ||
    areaRaw === 'island' ||
    areaRaw === 'national'
  ) {
    return areaRaw;
  }
  if (placeRaw) {
    return 'all';
  }
  return 'national';
}

export function framesEqual(left: GeoFrame, right: GeoFrame): boolean {
  return (
    left.grain === right.grain &&
    left.macro === right.macro &&
    left.path.map((place) => place.key).join('>') ===
      right.path.map((place) => place.key).join('>')
  );
}

export function breadcrumbLabels(
  frame: GeoFrame,
): { label: string; frame: GeoFrame | null }[] {
  if (frame.grain === 'overview') {
    return [{ label: 'National', frame: null }];
  }
  const crumbs: { label: string; frame: GeoFrame | null }[] = [
    { label: 'National', frame: OVERVIEW_FRAME },
  ];
  if (
    frame.macro === 'all' &&
    frame.grain === 'region' &&
    frame.path.length === 1
  ) {
    crumbs.push({ label: 'All regions', frame: null });
    return crumbs;
  }
  frame.path.forEach((place, index) => {
    if (place.key === NATIONAL_AREA_CODE) {
      return;
    }
    const isLast = index === frame.path.length - 1;
    crumbs.push({
      label: place.label,
      frame: isLast
        ? null
        : {
            grain: childGrainForAreaCode(place.key),
            path: frame.path.slice(0, index + 1),
            macro: frame.macro,
          },
    });
  });
  return crumbs;
}
