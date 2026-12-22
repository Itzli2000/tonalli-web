import type { Source } from '@/api/sources';
import { SOURCE_NAMES, STATE_WORDS, sourceLines } from './source-names';

// Thursday 15 January 2026, 12:00 in Mexico City. Every value is made up.
const now = new Date('2026-01-15T18:00:00.000Z');

const source = (name: Source['source'], changes: Partial<Source> = {}): Source => ({
  source: name,
  lastDataAt: null,
  lastRunAt: null,
  lastErrorAt: null,
  state: 'ok',
  ...changes,
});

describe('the words of the sources', () => {
  it('names the three sources and the four states', () => {
    expect(SOURCE_NAMES).toEqual({ health: 'Salud', hevy: 'Hevy', renpho: 'Báscula' });
    expect(STATE_WORDS).toEqual({ ok: 'Al día', behind: 'Atrasada', error: 'Con error', never: 'Sin datos todavía' });
  });

  it('says how long ago Health sent data', () => {
    expect(sourceLines(source('health', { lastDataAt: '2026-01-15T16:00:00.000Z' }), now)).toEqual(['Último dato hace 2 horas']);
  });

  it.each([
    ['2026-01-15T07:10:00.000Z', 'Último dato hoy a la 1:10'],
    ['2026-01-14T07:05:00.000Z', 'Último dato ayer a la 1:05'],
    ['2026-01-13T10:10:00.000Z', 'Último dato el 13 de enero a las 4:10'],
    ['2025-12-20T10:10:00.000Z', 'Último dato el 20 de diciembre de 2025 a las 4:10'],
  ])('says when a late Health last sent data: %s', (lastDataAt, line) => {
    expect(sourceLines(source('health', { state: 'behind', lastDataAt }), now)).toEqual([line]);
  });

  it('says that nothing has arrived from Health', () => {
    expect(sourceLines(source('health', { state: 'never' }), now)).toEqual(['Aún no llega nada de Salud']);
    // Its first delivery failed.
    expect(sourceLines(source('health', { state: 'error' }), now)).toEqual(['Aún no llega nada de Salud']);
  });

  it('says how long ago Hevy synced, not when it last brought something', () => {
    const hevy = source('hevy', { lastRunAt: '2026-01-15T16:00:00.000Z', lastDataAt: '2026-01-10T16:00:00.000Z' });
    expect(sourceLines(hevy, now)).toEqual(['Sincronizado hace 2 horas']);
    expect(sourceLines({ ...hevy, state: 'behind', lastRunAt: '2026-01-13T16:00:00.000Z' }, now)).toEqual([
      'Sincronizado hace 2 días',
    ]);
  });

  it('says that Hevy failed, and the day of its last workout, not of its last sync', () => {
    // A backfill: the data arrived on the 14th, the latest workout was on the 3rd in Mexico City.
    const failed = source('hevy', {
      state: 'error',
      lastDataAt: '2026-01-14T16:00:00.000Z',
      lastWorkoutAt: '2026-01-04T01:00:00.000Z',
    });
    expect(sourceLines(failed, now)).toEqual(['Falló la última sincronización', 'Último entreno: 3 ene']);
  });

  it('leaves the last workout out when there is none', () => {
    const failed = source('hevy', { state: 'error', lastDataAt: '2026-01-14T16:00:00.000Z', lastWorkoutAt: null });
    expect(sourceLines(failed, now)).toEqual(['Falló la última sincronización']);
  });

  it('says that nothing has arrived from Hevy', () => {
    expect(sourceLines(source('hevy', { state: 'never' }), now)).toEqual(['Aún no llega nada de Hevy']);
  });

  it.each(['ok', 'behind', 'error'] as const)('gives the upload and the last weigh-in of a scale that is %s', (state) => {
    const scale = source('renpho', { state, lastDataAt: '2026-01-13T16:00:00.000Z', lastMeasuredAt: '2026-01-09T13:15:00.000Z' });
    expect(sourceLines(scale, now)).toEqual(['Subido hace 2 días', 'Último pesaje: 9 ene']);
  });

  it('takes the day of the weigh-in in Mexico City, with its year when it is another one', () => {
    const scale = source('renpho', { lastDataAt: '2026-01-15T16:00:00.000Z', lastMeasuredAt: '2026-01-01T03:00:00.000Z' });
    expect(sourceLines(scale, now)).toEqual(['Subido hace 2 horas', 'Último pesaje: 31 dic 2025']);
  });

  it.each(['never', 'error'] as const)('says what to upload while nothing was, state %s', (state) => {
    expect(sourceLines(source('renpho', { state, lastMeasuredAt: null }), now)).toEqual([
      'Sube el CSV que exportas de la app de tu báscula.',
    ]);
  });
});
