import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** One of the three sources of data and its state, which the API computes. */
export type Source = components['schemas']['SourceDto'];

export async function getSources(baseUrl = apiUrl): Promise<Source[]> {
  const res = await fetch(`${baseUrl}/sources`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Source[];
}
