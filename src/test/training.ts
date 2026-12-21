import type { Training } from '@/api/training';

export type Counts = [strength: number, cardio: number, other: number] | null;
type Muscles = NonNullable<Training['muscles']>;

/** `count` months that end in `last`, oldest first. */
export function monthsUpTo(last: string, count: number): string[] {
  const [year, month] = last.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1));
    return date.toISOString().slice(0, 7);
  });
}

/** Made-up months, one per count, that end in January 2026 unless `last` says otherwise. */
export function makeMonths(counts: Counts[], last = '2026-01'): Training['months'] {
  return monthsUpTo(last, counts.length).map((month, i) => {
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
export const emptyTraining: Training = {
  ...makeTraining({ counts: noMonths, groups: null, hevy: { connected: false, lastRunAt: null } }),
  period: { key: '90d', range: { from: '2025-10-13', to: '2026-01-11' }, firstDay: null },
};

type Rows = [key: string, before: number, now: number][];

/** The same answer with its comparison on. In "average" the groups of the bars are the column "Ahora", as the API sends them. */
export function compared(
  training: Training,
  kind: 'average' | 'first_last',
  workouts: Rows = [['strength', 3, 2], ['cardio', 1, 2], ['other', 1, 0]],
  sets: Rows = [['all', 48, 36], ['back', 11, 12], ['legs', 9, 9], ['chest', 11, 7.5], ['shoulders', 9.5, 6], ['arms', 6, 4.5], ['core', 3, 1.5]],
): Training {
  const beforeRange = kind === 'average' ? { from: '2025-07-14', to: '2025-10-12' } : { from: '2025-10-13', to: '2025-10-19' };
  const nowRange = kind === 'average' ? { from: '2025-10-13', to: '2026-01-11' } : { from: '2026-01-05', to: '2026-01-11' };
  const rows = (list: Rows) => list.map(([key, before, now]) => ({ key, before, now, change: now - before }));
  return {
    ...training,
    comparison: { kind, beforeRange, nowRange },
    workoutsComparison: { status: 'ok', beforeRange, nowRange, rows: rows(workouts) },
    setsComparison: { status: 'ok', beforeRange, nowRange, rows: rows(sets) },
  };
}
