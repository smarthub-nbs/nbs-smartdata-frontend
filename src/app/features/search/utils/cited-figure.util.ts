import { CitedFigure } from '@app/features/datasets';

export interface CitedFigureInput {
  indicator: string;
  subgroup: string;
  area: string;
  period: string;
  value: number | null;
  sourceLabel: string;
  sourceUrl: string;
}

/** A figure can be quoted only when the row itself carries every citation part. */
export function citedFigure(input: CitedFigureInput): CitedFigure | null {
  const indicator = input.indicator.trim();
  const area = input.area.trim();
  const period = input.period.trim();
  const sourceLabel = input.sourceLabel.trim();
  const sourceUrl = input.sourceUrl.trim();
  if (
    !indicator ||
    !area ||
    !period ||
    !sourceLabel ||
    !sourceUrl ||
    input.value === null ||
    !Number.isFinite(input.value)
  ) {
    return null;
  }

  return {
    indicator,
    subgroup: input.subgroup.trim(),
    area,
    period,
    value: input.value,
    sourceLabel,
    sourceUrl,
  };
}

export function citationContext(figure: CitedFigure): string {
  return [figure.subgroup, figure.area, figure.period, figure.sourceLabel]
    .filter((part) => part.trim().length > 0)
    .join(' · ');
}
