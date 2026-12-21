import type { WorkoutPage, WorkoutRow } from '@/api/workouts';

/** A made-up session of Hevy. Its id is its name, so the tests are easy to read. */
export function hevyRow(id: string, row: Partial<WorkoutRow> = {}): WorkoutRow {
  return { id, source: 'hevy', activityType: 'strength', title: `Sesión ${id}`, day: '2026-01-12', durationMin: 47, sets: 14, activeKcal: null, ...row };
}

/** A made-up workout of the watch. */
export function watchRow(id: string, row: Partial<WorkoutRow> = {}): WorkoutRow {
  return { id, source: 'watch', activityType: 'walking', title: null, day: '2026-01-13', durationMin: 33, sets: null, activeKcal: 140, ...row };
}

export const makePage = (items: WorkoutRow[], nextAfter: string | null = null): WorkoutPage => ({ items, nextAfter });
