/** One fake answer per call to fetch, in order; an Error means the network failed. */
export type FakeAnswer = { status: number; body?: unknown } | Error;

export function mockFetch(...answers: FakeAnswer[]) {
  const fetchMock = vi.fn(async () => {
    const answer = answers.shift();
    if (!answer) throw new Error('No more fake answers');
    if (answer instanceof Error) throw answer;
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Fake answers by address, for screens that ask for more than one thing. A list is used in order and its last one stays. */
export function mockRoutes(routes: Record<string, FakeAnswer | FakeAnswer[]>) {
  const pending = new Map(Object.entries(routes).map(([url, answer]) => [url, [answer].flat()]));
  const fetchMock = vi.fn(async (url: string) => {
    const answers = pending.get(url);
    if (!answers) throw new Error(`No fake answer for ${url}`);
    const answer = answers.length > 1 ? answers.shift()! : answers[0];
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
