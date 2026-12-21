import type { components } from './contract';
import { apiQuery, DEFAULT_PERIOD, type Period } from '@/period';
import { apiUrl, errorFrom, withSession } from './http';

/** One exercise: its records of the whole history, and its sessions and points of the period, oldest first. */
export type Exercise = components['schemas']['ExerciseDto'];

/** Ejercicio has no "Comparar", so the period goes without it. */
export async function getExercise(templateId: string, period: Period = DEFAULT_PERIOD, baseUrl = apiUrl): Promise<Exercise> {
  const query = apiQuery({ ...period, compare: false });
  const res = await fetch(`${baseUrl}/exercises/${encodeURIComponent(templateId)}${query}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Exercise;
}
