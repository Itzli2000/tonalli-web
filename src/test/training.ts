import type { Training } from '@/api/training';

type Counts = [strength: number, cardio: number, other: number] | null;
type Muscles = NonNullable<Training['muscles']>;

const MONTHS = ['2025-08', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01'];

/** Six made-up months, from August 2025 to January 2026. */
export function makeMonths(counts: Counts[]): Training['months'] {
  return MONTHS.map((month, i) => {
    const [strength, cardio, other] = counts[i] ?? [null, null, null];
    return { month, strength, cardio, other, total: counts[i]?.reduce((sum, count) => sum + count, 0) ?? null };
  });
}

interface Options {
  counts?: Counts[];
  weeks?: number;
  groups?: [Muscles['groups'][number]['group'], number][] | null;
  hevy?: Partial<Training['hevy']>;
}

/** A made-up answer of GET /training. */
export function makeTraining({
  counts = [[5, 2, 0], [7, 4, 1], [6, 3, 0], [9, 1, 2], [10, 5, 0], [4, 2, 1]],
  weeks = 13,
  groups = [['back', 12], ['legs', 9], ['chest', 7.5], ['shoulders', 6], ['arms', 4.5], ['core', 1.5]],
  hevy,
}: Options = {}): Training {
  return {
    asOf: '2026-01-14',
    months: makeMonths(counts),
    muscles: groups && { weeks, groups: groups.map(([group, setsPerWeek]) => ({ group, setsPerWeek })) },
    hevy: { connected: true, lastRunAt: '2026-01-15T16:00:00.000Z', failing: false, ...hevy },
    // The 13 whole weeks up to asOf.
    period: { key: '90d', range: { from: '2025-10-13', to: '2026-01-11' }, firstDay: '2025-06-02' },
    comparison: null,
    workoutsComparison: null,
    setsComparison: null,
  };
}

export const noMonths: Counts[] = Array<null>(6).fill(null);
/** What GET /training answers to a user who has not sent anything yet. */
export const emptyTraining = makeTraining({
  counts: noMonths,
  groups: null,
  hevy: { connected: false, lastRunAt: null },
});
