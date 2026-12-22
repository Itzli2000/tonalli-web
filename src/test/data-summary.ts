import type { DataSummary } from '@/api/data-summary';

/** A made-up answer of GET /data: always the three sources, in the order of the API. */
export function makeDataSummary(over: Partial<DataSummary> = {}): DataSummary {
  return {
    firstDay: '2026-01-05',
    sources: [
      { source: 'health', count: 120, firstDay: '2026-01-05', lastDay: '2026-05-04' },
      { source: 'hevy', count: 24, firstDay: '2026-02-02', lastDay: '2026-05-01' },
      { source: 'renpho', count: 12, firstDay: '2026-03-02', lastDay: '2026-04-27' },
    ],
    ...over,
  };
}
