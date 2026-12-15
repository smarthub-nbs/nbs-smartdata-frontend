export interface ComparisonPlace {
  region: string;
  value: number;
}

export interface ComparisonSeries<T extends ComparisonPlace> {
  rows: T[];
  labels: string[];
  values: number[];
}

/** Largest value first, so the bar chart and click index share one order. */
export function comparisonSeries<T extends ComparisonPlace>(
  places: readonly T[],
): ComparisonSeries<T> {
  const rows = [...places].sort((left, right) => right.value - left.value);
  return {
    rows,
    labels: rows.map((row) => row.region),
    values: rows.map((row) => row.value),
  };
}

export function comparisonAxisTitles(
  isLine: boolean,
  unit: string,
): { x: string; y: string } {
  return {
    x: isLine ? '' : unit,
    y: isLine ? unit : '',
  };
}
