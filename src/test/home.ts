import type { Home } from '@/api/home';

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
    weightSeries: { range: { from: '2025-10-20', to: '2026-01-11' }, points: [], gaps: [] },
    usualRange: null,
    summary: 'Bajaste 0.4 kg en cuatro semanas.',
    weightAlert: null,
    staleSources: [],
    ...rest,
  };
}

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
  summary: 'Aún no hay datos suficientes para un resumen.',
});
