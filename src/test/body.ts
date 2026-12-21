import type { Body } from '@/api/body';
import { makeSeries } from './home';

type Weeks = (number | null)[];

/** The latest week with data of a series, as the API answers it. */
function latestOf({ points }: Body['weight']['series']): Body['weight']['latest'] {
  const last = points.findLast(({ value }) => value !== null);
  return last ? { value: last.value!, weekStart: last.date, lowConfidence: last.lowConfidence ?? false } : null;
}

interface Options {
  weight?: Weeks;
  lowConfidence?: number[];
  limitKg?: number | null;
  usualRange?: Body['weight']['usualRange'];
}

/** A made-up answer of GET /body: the 13 weeks from Monday 2025-10-20 to 2026-01-18. */
export function makeBody({
  weight = [81.7, 81.6, 81.5, 81.2, 81.3, 81, 80.9, 81, 80.6, 80.5, 80.6, 80.2, 80.1],
  lowConfidence = [],
  limitKg = 82,
  usualRange = { low: 80.6, high: 81.3 },
}: Options = {}): Body {
  const weightSeries = makeSeries(weight, lowConfidence);
  const bodyFatSeries = makeSeries([21, 20.9, 20.9, 20.7, 20.6, 20.6, 20.5, 20.4, 20.4, 20.3, 20.2, 20.2, 20.1]);
  return {
    asOf: '2026-01-18',
    weight: { latest: latestOf(weightSeries), average: 80.9, limitKg, usualRange, series: weightSeries },
    bodyFat: { latest: latestOf(bodyFatSeries), average: 20.5, change: { delta: -0.9, weeks: 12 }, series: bodyFatSeries },
  };
}
