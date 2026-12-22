import type { Home } from '@/api/home';
import { addDays } from '@/dates';

/** Twelve weeks from Monday 2025-10-20 with these values, and the gaps the API would name. */
export function makeSeries(values: (number | null)[], lowConfidence: number[] = [], start = '2025-10-20'): Home['weightSeries'] {
  const monday = (week: number) => addDays(start, week * 7);
  const gaps: Home['weightSeries']['gaps'] = [];
  for (let from = 0; from < values.length; from++) {
    if (values[from] !== null) continue;
    let to = from;
    while (values[to + 1] === null) to++;
    const weeks = to - from + 1;
    gaps.push({
      from: monday(from), to: addDays(monday(to), 6), kind: 'no_weigh_ins',
      label: `Sin pesajes, ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`,
    });
    from = to;
  }
  return {
    range: { from: monday(0), to: addDays(monday(values.length - 1), 6) },
    points: values.map((value, i) => ({ date: monday(i), value, lowConfidence: lowConfidence.includes(i) })),
    gaps,
  };
}

/** A made-up answer of GET /home: Thursday 2026-01-15 seen from the 16th. */
export function makeHome(changes: Partial<Omit<Home, 'indicators'>> & { indicators?: Partial<Home['indicators']> } = {}): Home {
  const { indicators, ...rest } = changes;
  return {
    asOf: '2026-01-15',
    indicators: {
      weight: {
        value: 80.2, unit: 'kg', asOf: '2026-01-15', stale: false,
        comparison: { status: 'ok', previous: 80.6, delta: -0.4, window: '4w' },
      },
      bodyFat: {
        value: 20, unit: '%', asOf: '2026-01-15', stale: false,
        comparison: { status: 'ok', previous: 19.7, delta: 0.3, window: '4w' },
      },
      energy: { value: 2500, unit: 'kcal', comparison: { status: 'ok', previous: 2380, delta: 120, window: '30d' } },
      sleep: { value: 408, unit: 'min', goal: 480 },
      steps: { value: 9000, unit: 'steps', goal: 10000 },
      strength: { value: 6, unit: 'sessions', comparison: { status: 'ok', previous: 12, delta: -6, window: 'month' } },
      ...indicators,
    },
    marginToLimitKg: 1.8,
    weightLimitKg: 82,
    weightSeries: makeSeries([81.1, 81, 80.9, 80.8, 80.7, 80.6, 80.6, 80.5, 80.4, 80.3, 80.3, 80.2]),
    summary: 'Bajaste 0.4 kg en cuatro semanas.',
    weightAlert: null,
    staleSources: [],
    ...rest,
  };
}

/**
 * The same day for someone whose weekly weight has been above the limit for the three complete weeks
 * since 2025-12-22. The series ends in the week of `asOf`, which the alert does not count.
 */
export const alertHome = makeHome({
  indicators: {
    weight: {
      value: 82.6, unit: 'kg', asOf: '2026-01-15', stale: false,
      comparison: { status: 'ok', previous: 81.9, delta: 0.7, window: '4w' },
    },
  },
  marginToLimitKg: -0.6,
  weightSeries: makeSeries([80.6, 80.7, 80.9, 81, 81.2, 81.4, 81.7, 81.9, 82.2, 82.4, 82.7, 82.6], [], '2025-10-27'),
  summary: 'Subiste 0.7 kg en cuatro semanas.',
  weightAlert: { weeksAbove: 3, limitKg: 82, since: '2025-12-22' },
});

const noComparison = (window: '4w' | '30d' | 'month') =>
  ({ status: 'no_data_to_compare', previous: null, delta: null, window }) as const;

/** What GET /home answers to a user who has not sent anything yet. */
export const emptyHome = makeHome({
  indicators: {
    weight: { value: null, unit: 'kg', asOf: null, stale: false, comparison: noComparison('4w') },
    bodyFat: { value: null, unit: '%', asOf: null, stale: false, comparison: noComparison('4w') },
    energy: { value: null, unit: 'kcal', comparison: noComparison('30d') },
    sleep: { value: null, unit: 'min', goal: 480 },
    steps: { value: null, unit: 'steps', goal: 10000 },
    strength: { value: null, unit: 'sessions', comparison: noComparison('month') },
  },
  marginToLimitKg: null,
  weightLimitKg: null,
  weightSeries: makeSeries(Array<null>(12).fill(null)),
  summary: 'Aún no hay datos suficientes para un resumen.',
});
