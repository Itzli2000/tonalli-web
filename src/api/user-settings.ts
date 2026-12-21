import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** The user's goals, weight limit and theme. */
export type UserSettings = components['schemas']['UserSettingsDto'];

export async function getUserSettings(baseUrl = apiUrl): Promise<UserSettings> {
  const res = await fetch(`${baseUrl}/settings`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as UserSettings;
}

/** Changes only the fields sent; answers all of them. */
export async function updateUserSettings(patch: Partial<UserSettings>, baseUrl = apiUrl): Promise<UserSettings> {
  const res = await fetch(`${baseUrl}/settings`, {
    ...withSession,
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as UserSettings;
}
