import {
  childGrainForAreaCode,
  currentPlace,
  skipEmptyDivision,
} from '@app/shared/geo/census-frame.util';
import {
  CensusPlaceQuery,
  GeoChartQuery,
  GeoFrame,
  GeoMacro,
  ISLAND_PARENT_CODE,
  MAINLAND_PARENT_CODE,
  ValueField,
} from '@app/shared/geo/census-geo.model';

function macroParentCode(macro: GeoMacro): string | undefined {
  if (macro === 'mainland') {
    return MAINLAND_PARENT_CODE;
  }
  if (macro === 'island') {
    return ISLAND_PARENT_CODE;
  }
  return undefined;
}

export function geoChartQuery(
  frame: GeoFrame,
  yField: ValueField,
): GeoChartQuery {
  const base: Pick<GeoChartQuery, 'xField' | 'yField' | 'metric' | 'keyField'> =
    {
      xField: 'area_name',
      yField,
      metric: 'sum',
      keyField: 'area_code',
    };
  const parent = currentPlace(frame);

  switch (frame.grain) {
    case 'region':
      return {
        ...base,
        areaLevel: 'LVL3',
        parentCode: macroParentCode(frame.macro),
        limit: 40,
      };
    case 'council':
      return {
        ...base,
        areaLevel: 'LVL5',
        parentCode: parent.key,
        limit: 100,
      };
    case 'division':
      return {
        ...base,
        areaLevel: 'LVL6',
        parentCode: parent.key,
        limit: 100,
      };
    case 'locality':
      if (childGrainForAreaCode(parent.key) === 'division') {
        return {
          ...base,
          areaLevel: 'LVL7',
          areaCodePrefix: parent.key,
          limit: 100,
        };
      }
      return {
        ...base,
        areaLevel: 'LVL7',
        parentCode: parent.key,
        limit: 100,
      };
    default:
      return {
        ...base,
        areaLevel: 'LVL1,LVL2',
        limit: 12,
      };
  }
}

/** Division first; if that grain is empty, localities under the council via prefix. */
export function censusPlaceQueries(
  frame: GeoFrame,
  yField: ValueField,
): CensusPlaceQuery[] {
  const primary: CensusPlaceQuery = {
    query: geoChartQuery(frame, yField),
    grain: frame.grain,
  };
  if (frame.grain !== 'division') {
    return [primary];
  }
  const fallbackFrame = skipEmptyDivision(frame);
  return [
    primary,
    {
      query: geoChartQuery(fallbackFrame, yField),
      grain: fallbackFrame.grain,
    },
  ];
}
