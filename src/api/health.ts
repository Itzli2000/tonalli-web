import type { components } from './contract';

/** A documented `GET /health` body: 200 (all up) or 503 (database down). */
export type HealthResponse =
  | components['schemas']['HealthOkDto']
  | components['schemas']['HealthDownDto'];

/**
 * Calls `GET /health`. Resolves with the body for the two documented answers
 * (200 and 503) and rejects on anything else: network errors, undocumented
 * statuses or no answer within `timeoutMs`.
 */
export async function fetchHealth(baseUrl: string, timeoutMs = 5000): Promise<HealthResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal, credentials: 'include' });
    if (res.status !== 200 && res.status !== 503) {
      throw new Error(`Unexpected status ${res.status} from /health`);
    }
    return (await res.json()) as HealthResponse;
  } finally {
    clearTimeout(timer);
  }
}
