import type { Report } from '@/api/report';

type Metric = Report['metrics'][number];
type Key = Metric['key'];

/** Made-up figures of every metric, before and now, in the order of the API. */
const FIGURES: [Key, number, number][] = [
  ['weight', 82.3, 80.9], ['bodyFat', 21.9, 20.5], ['muscleMass', 38.2, 38.9], ['fatMass', 18, 16.6],
  ['visceralFat', 9, 8], ['steps', 9450, 10210], ['totalKcal', 2410, 2440], ['sleepMin', 399, 412],
  ['vo2max', 41.2, 42.3], ['restingHr', 59, 57], ['hrvSdnn', 47, 49],
  ['strengthSessions', 2.4, 3.2], ['sets', 38, 41],
];

/** A metric compared, the change rounded as the API does. */
export const comparedMetric = (key: Key, before: number, now: number): Metric => ({
  key, status: 'ok', beforeRange: null, nowRange: null, before, now, change: Math.round((now - before) * 10) / 10, startEnd: null,
});

/** A metric without enough data in one of the two sides. */
export const notComparedMetric = (key: Key): Metric => ({
  key, status: 'no_data_to_compare', beforeRange: null, nowRange: null, before: null, now: null, change: null, startEnd: null,
});

/** A made-up answer of GET /report for 90 days: the 13 weeks before against the last 13. */
export function makeReport({ metrics = {}, kind = 'average' }: { metrics?: Partial<Record<Key, Metric>>; kind?: Report['kind'] } = {}): Report {
  const firstLast = kind === 'first_last';
  return {
    asOf: '2026-12-20',
    kind,
    before: { range: firstLast ? { from: '2026-01-05', to: '2026-01-11' } : { from: '2026-06-22', to: '2026-09-20' }, weeks: firstLast ? 1 : 13, stage: null },
    now: { range: firstLast ? { from: '2026-12-14', to: '2026-12-20' } : { from: '2026-09-21', to: '2026-12-20' }, weeks: firstLast ? 1 : 13, stage: null },
    metrics: FIGURES.map(([key, before, now]) => {
      const metric = metrics[key] ?? comparedMetric(key, before, now);
      if (!firstLast || metric.status !== 'ok') return metric;
      // In first_last every row has its weeks; most are those of the line above.
      return { ...metric, beforeRange: metric.beforeRange ?? { from: '2026-01-05', to: '2026-01-11' }, nowRange: metric.nowRange ?? { from: '2026-12-14', to: '2026-12-20' } };
    }),
  };
}

/** Nothing to compare in any metric. */
export const emptyReport: Report = {
  ...makeReport(),
  before: { range: null, weeks: 0, stage: null },
  now: { range: null, weeks: 0, stage: null },
  metrics: FIGURES.map(([key]) => notComparedMetric(key)),
};
