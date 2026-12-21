import type { Body } from '@/api/body';
import { makeSeries } from './home';

type Weeks = (number | null)[];

/** The latest week with data of a series, as the API answers it. */
function latestOf({ points }: NonNullable<Body['weight']['series']>): Body['weight']['latest'] {
  const last = points.findLast(({ value }) => value !== null);
  return last ? { value: last.value!, weekStart: last.date, lowConfidence: last.lowConfidence ?? false } : null;
}

interface Options {
  weight?: Weeks;
  lowConfidence?: number[];
  limitKg?: number | null;
  usualRange?: Body['weight']['usualRange'];
  bodyFat?: Weeks;
  change?: Body['bodyFat']['change'];
  /** The first day with data of the screen, whatever the period: null without any. */
  firstDay?: string | null;
  stages?: Body['stages'];
}

/** A made-up answer of GET /body: the 13 weeks from Monday 2025-10-20 to 2026-01-18. */
export function makeBody({
  weight = [81.7, 81.6, 81.5, 81.2, 81.3, 81, 80.9, 81, 80.6, 80.5, 80.6, 80.2, 80.1],
  lowConfidence = [],
  limitKg = 82,
  usualRange = { low: 80.6, high: 81.3 },
  bodyFat = [21, 20.9, 20.9, 20.7, 20.6, 20.6, 20.5, 20.4, 20.4, 20.3, 20.2, 20.2, 20.1],
  change = { delta: -0.9, weeks: 12 },
  firstDay = '2025-06-02',
  stages = [],
}: Options = {}): Body {
  const weightSeries = makeSeries(weight, lowConfidence);
  const bodyFatSeries = makeSeries(bodyFat);
  return {
    asOf: '2026-01-18',
    period: { key: '90d', range: weightSeries.range, firstDay },
    comparison: null,
    weight: { latest: latestOf(weightSeries), average: 80.9, limitKg, usualRange, series: weightSeries, context: null, comparison: null },
    bodyFat: { latest: latestOf(bodyFatSeries), average: 20.5, change, series: bodyFatSeries, context: null, comparison: null },
    stages,
  };
}

export const noWeeks: Weeks = Array<null>(13).fill(null);
/** What GET /body answers to a user who has not sent anything yet. */
export const emptyBody = makeBody({ weight: noWeeks, limitKg: null, usualRange: null, bodyFat: noWeeks, change: null, firstDay: null });

/** The same answer with "Comparar": weight and body fat compared with the period before, as the API does. */
export function withComparison(
  body: Body,
  { weight = compared(82.7, 80.9), bodyFat = compared(21.8, 20.5) }: { weight?: Compared; bodyFat?: Compared } = {},
): Body {
  return {
    ...body,
    comparison: { kind: 'average', beforeRange: null, nowRange: null },
    weight: { ...body.weight, comparison: weight },
    bodyFat: { ...body.bodyFat, comparison: bodyFat },
  };
}

type Compared = NonNullable<Body['weight']['comparison']>;

/** A metric compared between two periods; the change rounded as the API does. */
export function compared(before: number, now: number): Compared {
  return { status: 'ok', beforeRange: null, nowRange: null, before, now, change: Math.round((now - before) * 10) / 10 };
}

/** A metric without enough data in one of the two periods. */
export const notCompared: Compared = { status: 'no_data_to_compare', beforeRange: null, nowRange: null, before: null, now: null, change: null };

/** A made-up answer of GET /body?period=7d: the week of 2025-10-20, and the four before it to draw in grey. */
export function makeSevenDays({
  weight = [80.1],
  bodyFat = [20.1],
  weightBefore = [80.6, 80.5, 80.4, 80.2],
  bodyFatBefore = [20.5, 20.4, 20.3, 20.2],
}: { weight?: Weeks; bodyFat?: Weeks; weightBefore?: Weeks; bodyFatBefore?: Weeks } = {}): Body {
  const body = makeBody({ weight, bodyFat, usualRange: null, change: null });
  const before = (values: Weeks) => makeSeries(values, [], '2025-09-22');
  return {
    ...body,
    period: { ...body.period, key: '7d' },
    weight: { ...body.weight, context: before(weightBefore) },
    bodyFat: { ...body.bodyFat, context: before(bodyFatBefore) },
  };
}
