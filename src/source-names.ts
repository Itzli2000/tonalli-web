import type { Source } from '@/api/sources';
import { formatAgo, formatPastDay, formatShortPastDay, inMexicoCity } from '@/dates';

export const SOURCE_NAMES: Record<Source['source'], string> = { health: 'Salud', hevy: 'Hevy', renpho: 'Báscula' };

export const STATE_WORDS: Record<Source['state'], string> = {
  ok: 'Al día',
  behind: 'Atrasada',
  error: 'Con error',
  never: 'Sin datos todavía',
};

/** The lines under the name of a source: when its data last arrived. The API decides the state. */
export function sourceLines({ source, state, lastDataAt, lastRunAt, lastMeasuredAt, lastWorkoutAt }: Source, now: Date): string[] {
  const today = inMexicoCity(now).day;
  const shortDay = (instant: string) => formatShortPastDay(inMexicoCity(new Date(instant)).day, today);
  const ago = (instant: string) => formatAgo(new Date(instant), now);

  if (source === 'renpho') {
    if (!lastDataAt) return ['Sube el CSV que exportas de la app de tu báscula.'];
    const uploaded = `Subido ${ago(lastDataAt)}`;
    return lastMeasuredAt ? [uploaded, `Último pesaje: ${shortDay(lastMeasuredAt)}`] : [uploaded];
  }
  if (source === 'hevy') {
    if (state === 'error') {
      const failed = 'Falló la última sincronización';
      return lastWorkoutAt ? [failed, `Último entreno: ${shortDay(lastWorkoutAt)}`] : [failed];
    }
    return [lastRunAt ? `Sincronizado ${ago(lastRunAt)}` : 'Aún no llega nada de Hevy'];
  }
  if (!lastDataAt) return ['Aún no llega nada de Salud'];
  if (state !== 'behind') return [`Último dato ${ago(lastDataAt)}`];
  const last = inMexicoCity(new Date(lastDataAt));
  const day = last.day === today ? 'hoy' : `el ${formatPastDay(last.day, today)}`;
  return [`Último dato ${day} ${last.time.startsWith('1:') ? 'a la' : 'a las'} ${last.time}`];
}
