import type { components } from './contract';
import { apiQuery, DEFAULT_PERIOD, type Period } from '@/period';
import { apiUrl, errorFrom, withSession } from './http';

/** What Cuerpo shows: complete weeks of the period only, or its days when `period.unit` is 'day'. null means no data. */
export type Body = components['schemas']['BodyDto'];

export async function getBody(period: Period = DEFAULT_PERIOD, baseUrl = apiUrl): Promise<Body> {
  const res = await fetch(`${baseUrl}/body${apiQuery(period)}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Body;
}
