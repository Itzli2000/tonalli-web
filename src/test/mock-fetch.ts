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
