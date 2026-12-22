import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** What the API did with an uploaded file of the scale. */
export type RenphoUpload = components['schemas']['RenphoUploadDto'];

/** No Content-Type here: the browser writes it, with the boundary of the multipart body. */
export async function uploadRenphoCsv(file: File, baseUrl = apiUrl): Promise<RenphoUpload> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${baseUrl}/renpho/csv`, { ...withSession, method: 'POST', body: form });
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as RenphoUpload;
}
