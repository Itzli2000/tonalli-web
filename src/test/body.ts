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
  fatMass?: Weeks;
  muscleMass?: Weeks;
  scaleLatest?: Body['scaleLatest'];
  /** The first day with data of the screen, whatever the period: null without any. */
  firstDay?: string | null;
  stages?: Body['stages'];
}

type CompositionMetric = Body['composition']['fatMass'];

/** A metric of the composition, its average and change as given. */
function compositionMetric(values: Weeks, average: number | null, change: CompositionMetric['change']): CompositionMetric {
  const series = makeSeries(values);
  return { latest: latestOf(series), average, change, series, context: null, comparison: null };
}

type ScaleMetric = NonNullable<Body['scaleLatest']>['metrics'][number];

const scaleMetric = (key: ScaleMetric['key'], value: number, change: number): ScaleMetric => ({
  key, value, change, day: '2026-01-17', previousDay: '2025-12-18',
});

/** A made-up latest analysis of the scale, with the 7 metrics in the order of the API. */
export const scaleLatest: NonNullable<Body['scaleLatest']> = {
  uploadedAt: '2026-01-18T16:00:00.000Z',
  lastMeasuredAt: '2026-01-17T13:15:00.000Z',
  behind: false,
  muscleMassSince: '2025-06-02',
  metrics: [
    scaleMetric('visceral_fat', 8, -1),
    scaleMetric('body_water_pct', 55.4, 0.3),
    scaleMetric('muscle_mass_kg', 38.9, 0.2),
    scaleMetric('bone_mass_kg', 3.1, 0),
    scaleMetric('protein_pct', 17.8, 0.1),
    scaleMetric('bmr_kcal', 1710, 5),
    scaleMetric('metabolic_age', 33, -1),
  ],
};

/** A made-up composition of the same 13 weeks. */
export const composition: Body['composition'] = {
  fatMass: compositionMetric(
    [17.2, 17.1, 17, 16.8, 16.7, 16.7, 16.6, 16.5, 16.4, 16.3, 16.3, 16.2, 16.1], 16.6, { delta: -1.1, weeks: 12 },
  ),
  muscleMass: compositionMetric(
    [38.2, 38.2, 38.3, 38.3, 38.4, 38.5, 38.5, 38.6, 38.6, 38.7, 38.8, 38.8, 38.9], 38.5, { delta: 0.7, weeks: 12 },
  ),
};

/** A made-up answer of GET /body: the 13 weeks from Monday 2025-10-20 to 2026-01-18. */
export function makeBody({
  weight = [81.7, 81.6, 81.5, 81.2, 81.3, 81, 80.9, 81, 80.6, 80.5, 80.6, 80.2, 80.1],
  lowConfidence = [],
  limitKg = 82,
  usualRange = { low: 80.6, high: 81.3 },
  bodyFat = [21, 20.9, 20.9, 20.7, 20.6, 20.6, 20.5, 20.4, 20.4, 20.3, 20.2, 20.2, 20.1],
  change = { delta: -0.9, weeks: 12 },
  fatMass,
  muscleMass,
  scaleLatest: latestAnalysis = scaleLatest,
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
    composition: {
      fatMass: fatMass ? compositionMetric(fatMass, null, null) : composition.fatMass,
      muscleMass: muscleMass ? compositionMetric(muscleMass, null, null) : composition.muscleMass,
    },
    scaleLatest: latestAnalysis,
    stages,
  };
}

export const noWeeks: Weeks = Array<null>(13).fill(null);
/** What GET /body answers to a user who has not sent anything yet. */
export const emptyBody = makeBody({
  weight: noWeeks, limitKg: null, usualRange: null, bodyFat: noWeeks, change: null, firstDay: null,
  fatMass: noWeeks, muscleMass: noWeeks, scaleLatest: null,
});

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
  // One week of each mass, so no change: as the API answers.
  const body = makeBody({ weight, bodyFat, usualRange: null, change: null, fatMass: [17.2], muscleMass: [38.2] });
  const before = (values: Weeks) => makeSeries(values, [], '2025-09-22');
  return {
    ...body,
    period: { ...body.period, key: '7d' },
    weight: { ...body.weight, context: before(weightBefore) },
    bodyFat: { ...body.bodyFat, context: before(bodyFatBefore) },
  };
}
