import { mockFetch } from '@/test/mock-fetch';
import { makeBody } from '@/test/body';
import { getBody } from './body';
import { ApiCallError } from './http';

describe('getBody', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('without a period asks for the default, with no query', async () => {
    const fetchMock = mockFetch({ status: 200, body: makeBody() });
    await getBody();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/body', expect.objectContaining({ credentials: 'include' }));
  });

  it.each([
    [{ option: '90d', compare: false } as const, '/body'],
    [{ option: '7d', compare: false } as const, '/body?period=7d'],
    [{ option: 'todo', compare: true } as const, '/body?period=all&compare=previous'],
    [{ option: '90d', compare: true } as const, '/body?compare=previous'],
  ])('asks for %o as %s', async (period, url) => {
    const fetchMock = mockFetch({ status: 200, body: makeBody() });
    await getBody(period);
    expect(fetchMock).toHaveBeenCalledWith(url, expect.anything());
  });

  it('a wrong period is an error with its code', async () => {
    mockFetch({ status: 400, body: { error: 'INVALID_PERIOD', message: '' } });
    await expect(getBody()).rejects.toEqual(new ApiCallError('INVALID_PERIOD'));
  });
});
