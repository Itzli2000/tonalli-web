import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** What Inicio shows. In every indicator null means no data; 0 is a value. */
export type Home = components['schemas']['HomeDto'];

export async function getHome(baseUrl = apiUrl): Promise<Home> {
  const res = await fetch(`${baseUrl}/home`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Home;
}
