import type { components } from './contract';

export type Me = components['schemas']['MeDto'];
type ApiErrorCode = components['schemas']['ApiErrorDto']['error'];

const apiUrl = import.meta.env.VITE_API_URL ?? '';

/** A failed API call. `code` is the API's error code, or undefined when there was no usable answer. */
export class ApiCallError extends Error {
  constructor(readonly code?: ApiErrorCode) {
    super(code ?? 'API_UNAVAILABLE');
  }
}

async function errorFrom(res: Response): Promise<ApiCallError> {
  const body = (await res.json().catch(() => null)) as { error?: ApiErrorCode } | null;
  return new ApiCallError(body?.error);
}

// Every call sends the session cookie: the API lives on another origin of the same site.
const withSession: RequestInit = { credentials: 'include' };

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
