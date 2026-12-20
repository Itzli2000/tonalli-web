import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** What the API tells about the saved Hevy key: never the key itself. */
export type HevySettings = components['schemas']['HevySettingsDto'];

export async function getHevySettings(baseUrl = apiUrl): Promise<HevySettings> {
  const res = await fetch(`${baseUrl}/settings/hevy`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as HevySettings;
}

/** The API checks the key with Hevy before saving it encrypted. */
export async function saveHevyKey(apiKey: string, baseUrl = apiUrl): Promise<HevySettings> {
  const res = await fetch(`${baseUrl}/settings/hevy`, {
    ...withSession,
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey }),
  });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as HevySettings;
}

export async function removeHevyKey(baseUrl = apiUrl): Promise<void> {
  const res = await fetch(`${baseUrl}/settings/hevy`, { ...withSession, method: 'DELETE' });
  if (!res.ok) throw await errorFrom(res);
}
