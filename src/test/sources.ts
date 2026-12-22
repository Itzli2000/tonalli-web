import type { Source } from '@/api/sources';

/** A made-up answer of GET /sources: always the three, in the order of the API. */
export function makeSources(changes: Partial<Record<Source['source'], Partial<Source>>> = {}): Source[] {
  const sources: Source[] = [
    { source: 'health', lastDataAt: '2026-01-15T13:00:00.000Z', lastRunAt: null, lastErrorAt: null, state: 'ok' },
    { source: 'hevy', lastDataAt: '2026-01-14T18:30:00.000Z', lastRunAt: '2026-01-15T12:00:00.000Z', lastErrorAt: null, state: 'ok' },
    { source: 'renpho', lastDataAt: '2026-01-10T16:00:00.000Z', lastRunAt: null, lastErrorAt: null, state: 'ok', lastMeasuredAt: '2026-01-09T13:15:00.000Z' },
  ];
  return sources.map((source) => ({ ...source, ...changes[source.source] }));
}
