import { act } from '@testing-library/react';
import type { Mock } from 'vitest';

/** The content of a period while the one of a new choice loads, or null. */
export const busyArea = () => document.querySelector<HTMLElement>('[aria-busy=true]');

/** From now on each request waits for the test, which answers it by its address. */
export function answerByHand(fetchMock: Mock) {
  const waiting = new Map<string, (response: Response) => void>();
  fetchMock.mockImplementation((url: string) => new Promise<Response>((resolve) => waiting.set(url, resolve)));
  return (url: string, body: unknown, status = 200) => act(async () => waiting.get(url)!(new Response(JSON.stringify(body), { status })));
}
