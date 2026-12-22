import type { components } from './contract';
import { apiQuery, type Period } from '@/period';
import { apiUrl, errorFrom, withSession } from './http';

/** The metrics of the report, before and now: of a period against the one before, or of two stages. */
export type Report = components['schemas']['ReportDto'];

/** A period, or a stage against another one or against its own first week. */
export type ReportQuery = { period: Period } | { stage: string; against: string };

/** The report always compares, so "Comparar" never goes: the API would refuse it. */
function queryOf(query: ReportQuery): string {
  if ('period' in query) return apiQuery({ ...query.period, compare: false });
  return `?${new URLSearchParams({ stage: query.stage, against: query.against })}`;
}

export async function getReport(query: ReportQuery, baseUrl = apiUrl): Promise<Report> {
  const res = await fetch(`${baseUrl}/report${queryOf(query)}`, withSession);
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as Report;
}
