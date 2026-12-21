import type { Activity } from '@/api/activity';
import { addDays } from '@/dates';

type Days = (number | null)[];
type Months = (number | null)[];
const DAYS = 90;
const WEEKLY_DAYS = 63;

/** 90 days that go up and down around a value. */
export const days = (middle: number, swing = 0): Days =>
  Array.from({ length: DAYS }, (_, day) => Math.round(middle + swing * Math.sin(day * 1.7) * Math.cos(day / 9)));

/** The same days without data in those positions, both included. */
export const without = (values: Days, ...gaps: [from: number, to: number][]): Days =>
  values.map((value, day) => (gaps.some(([from, to]) => day >= from && day <= to) ? null : value));

/** The rule of the API: with fewer than 4 days with data there is no average. */
function average(values: Days): number | null {
  const known = values.filter((value) => value !== null);
  return known.length < 4 ? null : Math.round(known.reduce((sum, value) => sum + value, 0) / known.length);
}

/** "2025-12" is one month before 2026-01-15. */
function monthBefore(day: string, count: number): string {
  const [year, month] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 - count)).toISOString().slice(0, 7);
}

interface Options {
  asOf?: string;
  activeKcal?: Days;
  totalKcal?: Days;
  steps?: Days;
  sleep?: Days;
  stepsGoal?: number;
  sleepGoalMin?: number;
  vo2max?: Months;
  restingHr?: Months;
  hrvSdnn?: Months;
}

/**
 * A made-up answer of GET /activity: the 90 days from 2025-10-18 to 2026-01-15, and the 12 months
 * from February 2025 to January 2026.
 */
export function makeActivity({
  asOf = '2026-01-15',
  activeKcal = days(600, 100),
  totalKcal = days(2400, 120),
  steps = days(9000, 2500),
  sleep = days(420, 60),
  stepsGoal = 10000,
  sleepGoalMin = 420,
  vo2max = [40.1, 40, 40.4, 40.6, 41, 40.9, 41.3, 41.5, 41.4, 41.8, 42, 42.3],
  restingHr = [63, 64, 63, 62, 62, 61, 62, 60, 60, 59, 60, 59],
  hrvSdnn = [41, 40, 42, 43, 42, 44, 44, 45, 45, 46, 46, 48],
}: Options = {}): Activity {
  const day = (index: number) => addDays(asOf, index - (DAYS - 1));
  const range = { from: day(0), to: asOf };

  function series(values: Days, missing?: string): Activity['steps'] {
    const gaps: Activity['steps']['gaps'] = [];
    for (let from = 0; missing && from < DAYS; from++) {
      if (values[from] !== null) continue;
      let to = from;
      while (values[to + 1] === null) to++;
      gaps.push({ from: day(from), to: day(to), kind: 'no_watch_data', label: `${missing}, ${to - from + 1}` });
      from = to;
    }
    return { range, points: values.map((value, index) => ({ date: day(index), value })), gaps };
  }
  const average7 = (values: Days) => series(values.map((_, index) => average(values.slice(Math.max(0, index - 6), index + 1))));
  const bars = (values: Days): Activity['stepsBars'] => [
    ...Array.from({ length: WEEKLY_DAYS / 7 }, (_, week) => ({
      from: day(week * 7), to: day(week * 7 + 6), value: average(values.slice(week * 7, week * 7 + 7)), unit: 'week' as const,
    })),
    ...values.slice(WEEKLY_DAYS).map((value, index) => ({ from: day(WEEKLY_DAYS + index), to: day(WEEKLY_DAYS + index), value, unit: 'day' as const })),
  ];
  const count = (values: Days, goal: number) => {
    const known = values.filter((value) => value !== null);
    return { reached: known.filter((value) => value >= goal).length, withData: known.length };
  };

  return {
    asOf,
    period: { key: '90d', range, firstDay: '2025-06-02' },
    comparison: null,
    comparisons: null,
    activeKcal: series(activeKcal, 'Sin datos del reloj'),
    activeKcalBars: bars(activeKcal),
    totalKcalAvg7: average7(totalKcal),
    steps: series(steps, 'Sin datos del reloj'),
    stepsBars: bars(steps),
    stepsAvg7: average7(steps),
    stepsGoal,
    stepsGoalDays: count(steps, stepsGoal),
    sleep: series(sleep, 'Sin datos de sueño'),
    sleepBars: bars(sleep),
    sleepAvg7: average7(sleep),
    sleepGoalMin,
    sleepGoalNights: count(sleep, sleepGoalMin),
    fitnessMonthly: vo2max.map((value, index) => ({
      month: monthBefore(asOf, vo2max.length - 1 - index),
      vo2max: value,
      restingHr: restingHr[index],
      hrvSdnn: hrvSdnn[index],
      sleepMin: null,
    })),
    last14: Array.from({ length: 14 }, (_, position) => {
      const index = DAYS - 14 + position;
      const active = activeKcal[index];
      // The watch sends the calories and the exercise together.
      const total = active === null ? null : totalKcal[index];
      return {
        day: day(index),
        activeKcal: active,
        basalKcal: active === null || total === null ? null : total - active,
        totalKcal: total,
        steps: steps[index],
        exerciseMin: active === null ? null : 30 + (position * 7) % 40,
        sleepMin: sleep[index],
      };
    }),
  };
}

const nothing: Days = Array<null>(DAYS).fill(null);
export const noMonths: Months = Array<null>(12).fill(null);
/** What GET /activity answers to a user who has not sent anything yet. */
export const emptyActivity = makeActivity({
  activeKcal: nothing, totalKcal: nothing, steps: nothing, sleep: nothing,
  vo2max: noMonths, restingHr: noMonths, hrvSdnn: noMonths,
});
