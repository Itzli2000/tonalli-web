import type { components } from './contract';

type ApiError = components['schemas']['ApiErrorDto'];
type ApiErrorCode = ApiError['error'];
/** The stage that another one would overlap. */
export type OverlappedStage = components['schemas']['OverlappedStageDto'];

export const apiUrl = import.meta.env.VITE_API_URL ?? '';

/**
 * A failed API call. `code` is the API's error code, or undefined when there was no usable answer.
 * `stage` comes only with STAGE_OVERLAP: the stage that the one sent would overlap.
 * `details` comes only with INVALID_PAYLOAD of the scale CSV: the headers that are missing.
 */
export class ApiCallError extends Error {
  constructor(
    readonly code?: ApiErrorCode,
    readonly stage?: OverlappedStage,
    readonly details?: string[],
  ) {
    super(code ?? 'API_UNAVAILABLE');
  }
}

/** The event of `window` that says that the API no longer accepts the session. AuthGate listens to it. */
export const SESSION_EXPIRED = 'tonalli:session-expired';

/** The error of an answer that is not ok. When the session expired, it also tells AuthGate. */
export async function errorFrom(res: Response): Promise<ApiCallError> {
  const body = (await res.json().catch(() => null)) as Partial<ApiError> | null;
  if (body?.error === 'UNAUTHENTICATED') window.dispatchEvent(new Event(SESSION_EXPIRED));
  return new ApiCallError(body?.error, body?.stage, body?.details);
}

// Every call sends the session cookie: the API lives on another origin of the same site.
export const withSession: RequestInit = { credentials: 'include' };
