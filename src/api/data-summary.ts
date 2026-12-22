import type { components } from './contract';
import { apiUrl, errorFrom, withSession } from './http';

/** What is stored of each source and since when, which the API computes. */
export type DataSummary = components['schemas']['DataSummaryDto'];

export async function getDataSummary(baseUrl = apiUrl): Promise<DataSummary> {
  const res = await fetch(`${baseUrl}/data`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as DataSummary;
}
