import { ExploreIndicator } from '@app/features/explore/models/explore.model';

export function trendPeriods(
  indicator: ExploreIndicator | undefined,
): string[] {
  if (!indicator || indicator.kind !== 'time-series') {
    return [];
  }
  return [
    ...new Set(
      indicator.timeSeries
        .map((point) => point.label.trim())
        .filter((label) => label !== ''),
    ),
  ];
}

export function trendForPeriod(
  indicator: ExploreIndicator,
  period: string,
): ExploreIndicator {
  const selected = period.trim();
  if (!selected) {
    return indicator;
  }
  const timeSeries = indicator.timeSeries.filter(
    (point) => point.label.trim() === selected,
  );
  if (timeSeries.length === 0) {
    return indicator;
  }
  const facts = indicator.citationFacts;
  return {
    ...indicator,
    timeSeries,
    citationFacts: facts
      ? {
          ...facts,
          periods: facts.periods.includes(selected)
            ? [selected]
            : facts.periods,
        }
      : facts,
  };
}
