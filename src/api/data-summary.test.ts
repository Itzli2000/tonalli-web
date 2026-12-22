import { makeDataSummary } from '@/test/data-summary';
import { mockFetch } from '@/test/mock-fetch';
import { getDataSummary } from './data-summary';

describe('the summary of the stored data', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for it with the session and gives the answer of the API', async () => {
    const answered = makeDataSummary();
    const fetchMock = mockFetch({ status: 200, body: answered });
    expect(await getDataSummary()).toEqual(answered);
    expect(fetchMock).toHaveBeenCalledWith('/data', { credentials: 'include' });
  });

  it('fails with the code of the API', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL', message: '' } });
    await expect(getDataSummary()).rejects.toMatchObject({ code: 'INTERNAL' });
  });
});
