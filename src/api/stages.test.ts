import { mockFetch } from '@/test/mock-fetch';
import { ApiCallError } from './http';
import { createStage, deleteStage, getStages, updateStage, type Stage } from './stages';

const STAGE: Stage = { id: 'a/1', name: 'Etapa A', kind: 'other', startsOn: '2026-01-05', endsOn: null, note: null };
const sent = (fetchMock: ReturnType<typeof mockFetch>) => {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  return { url, method: init.method ?? 'GET', body: init.body === undefined ? undefined : JSON.parse(String(init.body)), credentials: init.credentials };
};
const overlap = {
  error: 'STAGE_OVERLAP',
  message: '',
  stage: { id: 'b', name: 'Etapa B', startsOn: '2026-01-01', endsOn: '2026-02-01' },
};

describe('the stages', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists them', async () => {
    const fetchMock = mockFetch({ status: 200, body: { stages: [STAGE] } });
    expect(await getStages()).toEqual([STAGE]);
    expect(sent(fetchMock)).toEqual({ url: '/stages', method: 'GET', body: undefined, credentials: 'include' });
  });

  it('creates one', async () => {
    const fetchMock = mockFetch({ status: 201, body: STAGE });
    const { name, kind, startsOn, endsOn, note } = STAGE;
    const input = { name, kind, startsOn, endsOn, note };
    expect(await createStage(input)).toEqual(STAGE);
    expect(sent(fetchMock)).toMatchObject({ url: '/stages', method: 'POST', body: input });
    expect(sent(fetchMock).body).not.toHaveProperty('closeStageId');
  });

  it('creates one and ends the open one in the same step', async () => {
    const fetchMock = mockFetch({ status: 201, body: STAGE });
    await createStage({ name: 'Etapa C', kind: 'deficit', startsOn: '2026-03-02' }, 'b');
    expect(sent(fetchMock).body).toEqual({ name: 'Etapa C', kind: 'deficit', startsOn: '2026-03-02', closeStageId: 'b' });
  });

  it('changes only what it is given', async () => {
    const fetchMock = mockFetch({ status: 200, body: STAGE });
    await updateStage('a/1', { endsOn: '2026-02-01' });
    expect(sent(fetchMock)).toMatchObject({ url: '/stages/a%2F1', method: 'PATCH', body: { endsOn: '2026-02-01' } });
  });

  it('deletes one, with an answer without a body', async () => {
    const fetchMock = mockFetch({ status: 204 });
    await expect(deleteStage('a/1')).resolves.toBeUndefined();
    expect(sent(fetchMock)).toMatchObject({ url: '/stages/a%2F1', method: 'DELETE' });
  });

  it.each([
    ['creating', () => createStage({ name: 'Etapa C', kind: 'other', startsOn: '2026-01-10' })],
    ['changing', () => updateStage('a', { startsOn: '2026-01-10' })],
  ])('an overlap when %s says with which stage', async (_, call) => {
    mockFetch({ status: 409, body: overlap });
    const error = await call().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiCallError);
    expect(error).toMatchObject({ code: 'STAGE_OVERLAP', stage: overlap.stage });
  });

  it('a stage that is not there is an error without a stage', async () => {
    mockFetch({ status: 404, body: { error: 'NOT_FOUND', message: '' } });
    const error = await deleteStage('a').catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: 'NOT_FOUND' });
    expect((error as ApiCallError).stage).toBeUndefined();
  });
});
