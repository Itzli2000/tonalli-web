import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** The two cards of Entrenos and the state of Hevy. null means no data and 0 is a month without workouts. */
export type Training = components['schemas']['TrainingDto'];

export async function getTraining(baseUrl = apiUrl): Promise<Training> {
  const res = await fetch(`${baseUrl}/training`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Training;
}
