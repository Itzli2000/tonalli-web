import type { components } from './contract';
import { apiQuery, DEFAULT_PERIOD, type Period } from '@/period';
import { apiUrl, errorFrom, withSession } from './http';

/** The two cards of Entrenos and the state of Hevy. null means no data and 0 is a month without workouts. */
export type Training = components['schemas']['TrainingDto'];

export async function getTraining(period: Period = DEFAULT_PERIOD, baseUrl = apiUrl): Promise<Training> {
  const res = await fetch(`${baseUrl}/training${apiQuery(period)}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Training;
}
