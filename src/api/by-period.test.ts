import { mockFetch } from '@/test/mock-fetch';
import type { Period } from '@/period';
import { getActivity } from './activity';
import { getExercise } from './exercise';
import { ApiCallError } from './http';
import { getTraining } from './training';

const ANSWER = { status: 200, body: {} };
const year: Period = { option: 'anio', compare: true };

describe('the screens by period', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['getActivity', () => getActivity(), '/activity'],
    ['getTraining', () => getTraining(), '/training'],
    ['getExercise', () => getExercise('T 1'), '/exercises/T%201'],
  ])('%s without a period asks for the default, with no query', async (_, load, url) => {
    const fetchMock = mockFetch(ANSWER);
    await load();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(url, expect.objectContaining({ credentials: 'include' }));
  });

  it.each([
    ['getActivity', () => getActivity(year), '/activity?period=ytd&compare=previous'],
    ['getTraining', () => getTraining({ option: '30d', compare: false }), '/training?period=30d'],
  ])('%s adds the period and "Comparar"', async (_, load, url) => {
    const fetchMock = mockFetch(ANSWER);
    await load();
    expect(fetchMock).toHaveBeenCalledWith(url, expect.anything());
  });

  it('getExercise adds the period, but never "Comparar": Ejercicio does not compare', async () => {
    const fetchMock = mockFetch(ANSWER, ANSWER);
    await getExercise('T-1', year);
    await getExercise('T-1', { option: '90d', compare: true });
    expect(fetchMock.mock.calls.map((call) => (call as unknown[])[0])).toEqual(['/exercises/T-1?period=ytd', '/exercises/T-1']);
  });

  it.each([
    ['getActivity', () => getActivity(year)],
    ['getTraining', () => getTraining(year)],
    ['getExercise', () => getExercise('T-1', year)],
  ])('%s: a wrong period is an error with its code', async (_, load) => {
    mockFetch({ status: 400, body: { error: 'INVALID_PERIOD', message: '' } });
    await expect(load()).rejects.toEqual(new ApiCallError('INVALID_PERIOD'));
  });
});
