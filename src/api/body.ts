import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** What Cuerpo shows: complete weeks only. null means no data. */
export type Body = components['schemas']['BodyDto'];

export async function getBody(baseUrl = apiUrl): Promise<Body> {
  const res = await fetch(`${baseUrl}/body`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Body;
}
