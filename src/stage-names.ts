import type { Stage } from '@/api/stages';
import { formatDay, formatPastDay } from '@/dates';

export const KIND_NAMES: Record<Stage['kind'], string> = {
  deficit: 'Déficit',
  transition: 'Transición',
  maintenance: 'Mantenimiento',
  other: 'Otra',
};

/**
 * "Desde el 2 de noviembre" for an open stage, "11 de mayo al 25 de octubre" for one with an end,
 * and "6 al 20 de julio" inside one month. A side has its year when it is not the year of today,
 * and the start also when it is not the year of the end.
 */
export function stageDates({ startsOn, endsOn }: Pick<Stage, 'startsOn' | 'endsOn'>, today: string): string {
  if (endsOn === null) return `Desde el ${formatPastDay(startsOn, today)}`;
  const sameYear = startsOn.slice(0, 4) === endsOn.slice(0, 4);
  const start =
    sameYear && startsOn.slice(5, 7) === endsOn.slice(5, 7)
      ? String(Number(startsOn.slice(8)))
      : sameYear
        ? formatDay(startsOn)
        : formatPastDay(startsOn, today);
  return `${start} al ${formatPastDay(endsOn, today)}`;
}
