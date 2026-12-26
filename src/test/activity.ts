import type { Activity } from '@/api/activity';
import { addDays } from '@/dates';

type Days = (number | null)[];
type Months = (number | null)[];
const DAYS = 90;
const WEEKLY_DAYS = 63;

/** 90 days, or `length`, that go up and down around a value. */
export const days = (middle: number, swing = 0, length = DAYS): Days =>
  Array.from({ length }, (_, day) => Math.round(middle + swing * Math.sin(day * 1.7) * Math.cos(day / 9)));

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

type Key = Activity['period']['key'];

/** How many days each period has, as the API counts them: "ytd" from January 1. */
function lengthOf(key: Key, asOf: string): number {
  if (key === 'ytd') return (Date.parse(asOf) - Date.parse(`${asOf.slice(0, 4)}-01-01`)) / 86_400_000 + 1;
  return { '7d': 7, '30d': 30, '90d': DAYS, all: 650, custom: DAYS }[key];
}

interface Options {
  /** The period: its days and how the API groups its bars. */
  key?: Key;
  asOf?: string;
  /** A period by days, with these averages of its days. */
  averages?: Activity['averages'];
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
  key = '90d',
  asOf = '2026-01-15',
  activeKcal = days(600, 100, lengthOf(key, asOf)),
  totalKcal = days(2400, 120, lengthOf(key, asOf)),
  steps = days(9000, 2500, lengthOf(key, asOf)),
  sleep = days(420, 60, lengthOf(key, asOf)),
  stepsGoal = 10000,
  sleepGoalMin = 420,
  vo2max = [40.1, 40, 40.4, 40.6, 41, 40.9, 41.3, 41.5, 41.4, 41.8, 42, 42.3],
  restingHr = [63, 64, 63, 62, 62, 61, 62, 60, 60, 59, 60, 59],
  hrvSdnn = [41, 40, 42, 43, 42, 44, 44, 45, 45, 46, 46, 48],
  averages,
}: Options = {}): Activity {
  const length = lengthOf(key, asOf);
  const day = (index: number) => addDays(asOf, index - (length - 1));
  const range = { from: day(0), to: asOf };

  function series(values: Days, missing?: string): Activity['steps'] {
    const gaps: Activity['steps']['gaps'] = [];
    for (let from = 0; missing && from < length; from++) {
      if (values[from] !== null) continue;
      let to = from;
      while (values[to + 1] === null) to++;
      gaps.push({ from: day(from), to: day(to), kind: 'no_watch_data', label: `${missing}, ${to - from + 1}` });
      from = to;
    }
    return { range, points: values.map((value, index) => ({ date: day(index), value })), gaps };
  }
  const average7 = (values: Days) => series(values.map((_, index) => average(values.slice(Math.max(0, index - 6), index + 1))));
  const bar = (values: Days, from: number, to: number, unit: Activity['stepsBars'][number]['unit']) => {
    const part = values.slice(from, to + 1);
    // A bar needs data in at least half of its days.
    const known = part.filter((value) => value !== null);
    const value = known.length < Math.ceil(part.length / 2) ? null : Math.round(known.reduce((sum, v) => sum + v!, 0) / known.length);
    return { from: day(from), to: day(to), value, unit };
  };
  /** Weeks counted back from the last day, so only the first one can be short; or calendar months. */
  function groups(by: 'week' | 'month'): [number, number][] {
    const ends: [number, number][] = [];
    for (let to = length - 1; to >= 0; ) {
      const from = by === 'week' ? Math.max(0, to - 6) : Math.max(0, to - (Number(day(to).slice(8)) - 1));
      ends.unshift([from, to]);
      to = from - 1;
    }
    return ends;
  }
  const bars = (values: Days): Activity['stepsBars'] => {
    if (length <= 31) return values.map((_, index) => bar(values, index, index, 'day'));
    if (key !== '90d') {
      const by = length <= 26 * 7 ? 'week' : 'month';
      return groups(by).map(([from, to]) => bar(values, from, to, by));
    }
    return barsOf90(values);
  };
  const barsOf90 = (values: Days): Activity['stepsBars'] => [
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
    period: { key, ...(averages && { unit: 'day' as const }), range, firstDay: '2025-06-02' },
    comparison: null,
    comparisons: null,
    ...(averages && { averages }),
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
      const index = length - 14 + position;
      // The last 14 days do not follow the period: in 7 d the first ones are before it, with made-up values.
      const of = (values: Days, before: number) => (index < 0 ? before : values[index]);
      const active = of(activeKcal, 600);
      // The watch sends the calories and the exercise together.
      const total = active === null ? null : of(totalKcal, 2400);
      return {
        day: day(index),
        activeKcal: active,
        basalKcal: active === null || total === null ? null : total - active,
        totalKcal: total,
        steps: of(steps, 9000),
        exerciseMin: active === null ? null : 30 + (position * 7) % 40,
        sleepMin: of(sleep, 420),
      };
    }),
  };
}

const nothing: Days = Array<null>(DAYS).fill(null);
export const noMonths: Months = Array<null>(12).fill(null);
/** What GET /activity answers to a user who has not sent anything yet. */
const blank = makeActivity({
  activeKcal: nothing, totalKcal: nothing, steps: nothing, sleep: nothing,
  vo2max: noMonths, restingHr: noMonths, hrvSdnn: noMonths,
});
export const emptyActivity: Activity = { ...blank, period: { ...blank.period, firstDay: null } };
/** Data before the period, and none in it: the API knows a first day. */
export const emptyPeriod: Activity = blank;

type Compared = NonNullable<Activity['comparisons']>['steps'];
type Comparisons = NonNullable<Activity['comparisons']>;

/** A metric compared between two periods, as the API does: the change is now minus before. */
export const compared = (before: number, now: number): Compared => ({
  status: 'ok', beforeRange: null, nowRange: null, before, now, change: Math.round((now - before) * 10) / 10,
});

/** A metric without enough data in one of the two periods. */
export const notCompared: Compared = { status: 'no_data_to_compare', beforeRange: null, nowRange: null, before: null, now: null, change: null };

/** The same answer with "Comparar", every metric compared with the period before unless given. Made-up figures. */
export function withComparisons(activity: Activity, metrics: Partial<Comparisons> = {}, kind: 'average' | 'first_last' = 'average'): Activity {
  return {
    ...activity,
    comparison: { kind, beforeRange: null, nowRange: null },
    comparisons: {
      totalKcal: compared(2300, 2350), steps: compared(8800, 9100), sleepMin: compared(400, 412),
      vo2max: compared(41.2, 42.3), restingHr: compared(60, 59), hrvSdnn: compared(46, 48),
      ...metrics,
    },
  };
}
