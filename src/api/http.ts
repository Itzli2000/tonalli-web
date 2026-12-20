import type { components } from './contract';

type ApiErrorCode = components['schemas']['ApiErrorDto']['error'];

export const apiUrl = import.meta.env.VITE_API_URL ?? '';

/** A failed API call. `code` is the API's error code, or undefined when there was no usable answer. */
export class ApiCallError extends Error {
  constructor(readonly code?: ApiErrorCode) {
    super(code ?? 'API_UNAVAILABLE');
  }
}

export async function errorFrom(res: Response): Promise<ApiCallError> {
  const body = (await res.json().catch(() => null)) as { error?: ApiErrorCode } | null;
  return new ApiCallError(body?.error);
}

// Every call sends the session cookie: the API lives on another origin of the same site.
export const withSession: RequestInit = { credentials: 'include' };
