import { errorFrom, SESSION_EXPIRED } from './http';

const answer = (status: number, error: string) => new Response(JSON.stringify({ error, message: '' }), { status });

describe('errorFrom', () => {
  const onExpired = vi.fn();
  beforeEach(() => {
    onExpired.mockReset();
    window.addEventListener(SESSION_EXPIRED, onExpired);
  });
  afterEach(() => window.removeEventListener(SESSION_EXPIRED, onExpired));

  it('says that the session expired when the code is UNAUTHENTICATED', async () => {
    expect((await errorFrom(answer(401, 'UNAUTHENTICATED'))).code).toBe('UNAUTHENTICATED');
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['wrong credentials', answer(401, 'INVALID_CREDENTIALS')],
    ['a server error', answer(500, 'INTERNAL')],
    ['an answer that is not of the API', new Response('<html>', { status: 401 })],
  ])('does not say it with %s', async (_, res) => {
    await errorFrom(res);
    expect(onExpired).not.toHaveBeenCalled();
  });
});

describe('the stage of an error', () => {
  const stage = { id: 'b', name: 'Etapa B', startsOn: '2026-01-01', endsOn: null };

  it('comes with an overlap', async () => {
    const res = new Response(JSON.stringify({ error: 'STAGE_OVERLAP', message: '', stage }), { status: 409 });
    expect((await errorFrom(res)).stage).toEqual(stage);
  });

  it('is not there in other errors', async () => {
    expect((await errorFrom(answer(500, 'INTERNAL'))).stage).toBeUndefined();
  });
});

describe('the details of an error', () => {
  it('come when the API sends them', async () => {
    const res = new Response(JSON.stringify({ error: 'INVALID_PAYLOAD', message: '', details: ['Fecha'] }), { status: 422 });
    expect((await errorFrom(res)).details).toEqual(['Fecha']);
  });

  it('are not there in other errors', async () => {
    expect((await errorFrom(answer(422, 'INVALID_PAYLOAD'))).details).toBeUndefined();
  });
});
