import type { paths } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

type Confirmation = paths['/data']['delete']['requestBody']['content']['application/json'];

const confirmation: Confirmation = { confirm: 'BORRAR TODO' };

/** Deletes all the health data of the user. The API answers 204, without a body. */
export async function deleteHealthData(baseUrl = apiUrl): Promise<void> {
  const res = await fetch(`${baseUrl}/data`, {
    ...withSession,
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(confirmation),
  });
  if (!res.ok) throw await errorFrom(res);
}
