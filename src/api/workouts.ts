import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** Up to 20 sessions, newest first. `nextAfter` is null on the last page. */
export type WorkoutPage = components['schemas']['WorkoutPageDto'];
export type WorkoutRow = components['schemas']['WorkoutRowDto'];

/** The first page, or the one that follows the session `after`. */
export async function getWorkouts(after?: string, baseUrl = apiUrl): Promise<WorkoutPage> {
  const query = after === undefined ? '' : `?${new URLSearchParams({ after })}`;
  const res = await fetch(`${baseUrl}/workouts${query}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as WorkoutPage;
}

/** One session with its exercises, in order. */
export type Workout = components['schemas']['WorkoutDetailDto'];

export async function getWorkout(id: string, baseUrl = apiUrl): Promise<Workout> {
  const res = await fetch(`${baseUrl}/workouts/${encodeURIComponent(id)}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Workout;
}
