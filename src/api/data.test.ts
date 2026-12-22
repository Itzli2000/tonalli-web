import { mockFetch } from '@/test/mock-fetch';
import { deleteHealthData } from './data';

describe('deleting the health data', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the exact confirmation and resolves on 204', async () => {
    const fetchMock = mockFetch({ status: 204 });
    await expect(deleteHealthData()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('/data', {
      credentials: 'include',
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: '{"confirm":"BORRAR TODO"}',
    });
  });

  it('fails with the code of the API', async () => {
    mockFetch({ status: 409, body: { error: 'SYNC_IN_PROGRESS', message: '' } });
    await expect(deleteHealthData()).rejects.toMatchObject({ code: 'SYNC_IN_PROGRESS' });
  });
});
