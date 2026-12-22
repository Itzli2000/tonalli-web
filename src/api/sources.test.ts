import { mockFetch } from '@/test/mock-fetch';
import { makeSources } from '@/test/sources';
import { getSources } from './sources';

describe('the sources', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for them with the session and keeps the order of the API', async () => {
    // Not alphabetical nor the usual order, so a sort would show.
    const answered = makeSources().reverse();
    const fetchMock = mockFetch({ status: 200, body: answered });
    expect(await getSources()).toEqual(answered);
    expect(fetchMock).toHaveBeenCalledWith('/sources', { credentials: 'include' });
  });

  it('fails with the code of the API', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL', message: '' } });
    await expect(getSources()).rejects.toMatchObject({ code: 'INTERNAL' });
  });
});
