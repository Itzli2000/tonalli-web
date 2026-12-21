import type { Workout, WorkoutPage, WorkoutRow } from '@/api/workouts';

/** A made-up session of Hevy. Its id is its name, so the tests are easy to read. */
export function hevyRow(id: string, row: Partial<WorkoutRow> = {}): WorkoutRow {
  return { id, source: 'hevy', activityType: 'strength', title: `Sesión ${id}`, day: '2026-01-12', durationMin: 47, sets: 14, activeKcal: null, ...row };
}

/** A made-up workout of the watch. */
export function watchRow(id: string, row: Partial<WorkoutRow> = {}): WorkoutRow {
  return { id, source: 'watch', activityType: 'walking', title: null, day: '2026-01-13', durationMin: 33, sets: null, activeKcal: 140, ...row };
}

export const makePage = (items: WorkoutRow[], nextAfter: string | null = null): WorkoutPage => ({ items, nextAfter });

export function makeExercise(title: string, exercise: Partial<Workout['exercises'][number]> = {}): Workout['exercises'][number] {
  const best = { weightKg: 40, reps: 9, durationS: null, distanceM: null };
  return { position: 0, templateId: `T-${title}`, title, sets: 4, best, volumeKg: 1380, hasDetail: true, ...exercise };
}

/** The detail of `hevyRow(id)`, with exercises whose names say the session. */
export function makeWorkout(id: string, workout: Partial<Workout> = {}): Workout {
  const exercises = [makeExercise(`Press ${id}`), makeExercise(`Remo ${id}`, { position: 1, volumeKg: 2100.5 })];
  return { id, title: `Sesión ${id}`, day: '2026-01-12', durationMin: 47, sets: 14, volumeKg: 3480.5, exercises, ...workout };
}
