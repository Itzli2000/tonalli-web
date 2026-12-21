import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** What Actividad shows. In every series and bar null means no data; 0 is a value. */
export type Activity = components['schemas']['ActivityDto'];

export async function getActivity(baseUrl = apiUrl): Promise<Activity> {
  const res = await fetch(`${baseUrl}/activity`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Activity;
}
