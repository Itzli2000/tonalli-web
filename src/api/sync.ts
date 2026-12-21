import { apiUrl, errorFrom, withSession } from './http';

/** Brings what is new in Hevy. The API answers when everything is saved. */
export async function syncHevy(baseUrl = apiUrl): Promise<void> {
  const res = await fetch(`${baseUrl}/sync/hevy`, { ...withSession, method: 'POST' });
  if (!res.ok) throw await errorFrom(res);
}
