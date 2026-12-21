import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** One exercise: its records of the whole history and its sessions of the last 90 days, oldest first. */
export type Exercise = components['schemas']['ExerciseDto'];

export async function getExercise(templateId: string, baseUrl = apiUrl): Promise<Exercise> {
  const res = await fetch(`${baseUrl}/exercises/${encodeURIComponent(templateId)}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Exercise;
}
