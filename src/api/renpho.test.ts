import { mockFetch } from '@/test/mock-fetch';
import { ApiCallError } from './http';
import { uploadRenphoCsv, type RenphoUpload } from './renpho';

const file = new File(['made,up'], 'made-up.csv', { type: 'text/csv' });
const result: RenphoUpload = {
  rowsRead: 12, rowsSkipped: 1, stored: 9, duplicate: 2, from: '2026-01-05', to: '2026-01-15', duplicateFile: false,
};

describe('uploading the scale CSV', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('posts the file under `file`, and leaves the Content-Type to the browser', async () => {
    const fetchMock = mockFetch({ status: 200, body: result });
    expect(await uploadRenphoCsv(file)).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/renpho/csv');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    // Only the browser knows the boundary of the multipart body.
    expect(init.headers).toBeUndefined();
    const form = init.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect([...form.keys()]).toEqual(['file']);
    expect(form.get('file')).toMatchObject({ name: 'made-up.csv', size: file.size });
  });

  it.each([
    [413, 'PAYLOAD_TOO_LARGE', undefined],
    [422, 'INVALID_PAYLOAD', ['Fecha', 'Hora']],
  ])('a %i fails with its code and details', async (status, code, details) => {
    mockFetch({ status, body: { error: code, message: '', details } });
    const error = await uploadRenphoCsv(file).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiCallError);
    expect(error).toMatchObject({ code });
    expect((error as ApiCallError).details).toEqual(details);
  });
});
