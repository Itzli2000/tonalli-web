import { formatShortPastRange } from './dates';

/** A range of whole weeks, or of the days of a period by days. */
export interface WeekRange {
  from: string;
  to: string;
}

/** 'average' compares two periods; 'first_last' compares the first week with data with the last one. */
export type ComparisonKind = 'average' | 'first_last';

/** What every comparison says, with one figure or with many. */
export interface ComparisonBase {
  status: 'ok' | 'no_data_to_compare';
  beforeRange: WeekRange | null;
  nowRange: WeekRange | null;
}

/** One metric, as the API compares it. Without enough data its figures are null. */
export interface ComparedMetric extends ComparisonBase {
  before: number | null;
  now: number | null;
  change: number | null;
}

export const NOTHING_TO_COMPARE = 'Sin datos para comparar';

/** "+0.5", "−1.4 kg" or "Igual": the sign is the only mark, because more is not always better. */
export function formatChange(change: number, format: (value: number) => string, unit?: string): string {
  if (change === 0) return 'Igual';
  // The real minus sign, as wide as the plus.
  return `${change < 0 ? '−' : '+'}${withUnit(format(Math.abs(change)), unit)}`;
}

/** "80.9 kg", or only the figure without a unit. */
export const withUnit = (figure: string, unit?: string) => (unit ? `${figure} ${unit}` : figure);

/**
 * The dates of the two weeks, or nothing between two periods, whose dates are above the cards.
 * `asOf` is the last day that counts: a week of another year says its year.
 */
export function comparedWeeks(kind: ComparisonKind, { beforeRange, nowRange }: ComparisonBase, asOf: string): { before?: string; now?: string } {
  if (kind === 'average' || !beforeRange || !nowRange) return {};
  const write = (range: WeekRange) => formatShortPastRange(range, asOf);
  return { before: write(beforeRange), now: write(nowRange) };
}

/** The two sides of "Comparar", over the cards. `asOf` is the last day that counts. */
export interface ComparedDates {
  before: WeekRange;
  now: WeekRange;
  asOf: string;
}

/**
 * The dates of a whole screen, as the API sends them: the two periods, or in first against last the
 * earliest and the latest week of its cards. None when no card compares.
 */
export function comparedDates(comparison: Pick<ComparisonBase, 'beforeRange' | 'nowRange'> | null, asOf: string): ComparedDates | null {
  if (!comparison?.beforeRange || !comparison.nowRange) return null;
  return { before: comparison.beforeRange, now: comparison.nowRange, asOf };
}

/** How long passed between the first and the last value: "12 semanas", or "29 días" in a period by days. */
export function spanOf({ weeks, days }: { weeks: number; days?: number }): string {
  if (days !== undefined) return `${days} ${days === 1 ? 'día' : 'días'}`;
  return `${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`;
}
