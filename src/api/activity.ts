import type { components } from './contract';
import { apiQuery, DEFAULT_PERIOD, type Period } from '@/period';
import { apiUrl, errorFrom, withSession } from './http';

/** What Actividad shows. In every series and bar null means no data; 0 is a value. */
export type Activity = components['schemas']['ActivityDto'];

export async function getActivity(period: Period = DEFAULT_PERIOD, baseUrl = apiUrl): Promise<Activity> {
  const res = await fetch(`${baseUrl}/activity${apiQuery(period)}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Activity;
}
