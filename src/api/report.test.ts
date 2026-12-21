import { mockFetch } from '@/test/mock-fetch';
import { ApiCallError } from './http';
import { getReport } from './report';

const ANSWER = { status: 200, body: {} };

describe('getReport', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [{ option: '90d', compare: false } as const, '/report'],
    [{ option: 'anio', compare: false } as const, '/report?period=ytd'],
    // The report always compares: "Comparar" is not sent, or the API would refuse it.
    [{ option: '30d', compare: true } as const, '/report?period=30d'],
    [{ option: '90d', compare: true } as const, '/report'],
  ])('asks for the period %o as %s, with the session', async (period, url) => {
    const fetchMock = mockFetch(ANSWER);
    await getReport({ period });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(url, expect.objectContaining({ credentials: 'include' }));
  });

  it('asks for two stages, or a stage against its first week', async () => {
    const fetchMock = mockFetch(ANSWER, ANSWER);
    await getReport({ stage: 'S 2', against: 'S-1' });
    await getReport({ stage: 'S-2', against: 'first_week' });
    expect(fetchMock.mock.calls.map((call) => (call as unknown[])[0])).toEqual([
      '/report?stage=S+2&against=S-1',
      '/report?stage=S-2&against=first_week',
    ]);
  });

  it('a wrong query is an error with its code', async () => {
    mockFetch({ status: 400, body: { error: 'INVALID_PERIOD', message: '' } });
    await expect(getReport({ stage: 'S-2', against: 'S-2' })).rejects.toEqual(new ApiCallError('INVALID_PERIOD'));
  });
});
