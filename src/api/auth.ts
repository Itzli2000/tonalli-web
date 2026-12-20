import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

export type Me = components['schemas']['MeDto'];

/** The signed-in user, or null when there is no session. Rejects when the API cannot answer. */
export async function getMe(baseUrl = apiUrl): Promise<Me | null> {
  const res = await fetch(`${baseUrl}/auth/me`, withSession);
  if (res.status === 401) return null;
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Me;
}

export async function login(email: string, password: string, baseUrl = apiUrl): Promise<Me> {
  const res = await fetch(`${baseUrl}/auth/login`, {
    ...withSession,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Me;
}

export async function logout(baseUrl = apiUrl): Promise<void> {
  const res = await fetch(`${baseUrl}/auth/logout`, { ...withSession, method: 'POST' });
  if (!res.ok && res.status !== 401) throw await errorFrom(res);
}
