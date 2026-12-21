import { formatShortDay, formatShortMonth } from '@/dates';
import { CHARACTER } from './weekly-line-geometry';

/** Between two dates. */
const SPACE = 6;

/**
 * The dates under a chart with one mark per session: the first and the last day, and each month at its
 * first session. Every text is centered on its mark, inside the plot, and one that would touch another is left out.
 */
export function sessionDates(days: string[], x: (session: number) => number, left: number, right: number) {
  const place = (text: string, session: number) => {
    const half = (text.length * CHARACTER) / 2;
    return { text, x: Math.min(Math.max(x(session), left + half), right - half), half };
  };
  const last = days.length - 1;
  const ends = [place(formatShortDay(days[0]), 0), ...(last > 0 ? [place(formatShortDay(days[last]), last)] : [])];
  const shown = ends.slice(0, 1);
  const isFree = (date: (typeof ends)[number]) =>
    [...shown, ...ends].every((other) => Math.abs(date.x - other.x) >= date.half + other.half + SPACE);
  for (let i = 1; i < last; i++) {
    if (days[i].slice(0, 7) === days[i - 1].slice(0, 7)) continue;
    const month = place(formatShortMonth(days[i]), i);
    if (isFree(month)) shown.push(month);
  }
  return [...shown, ...ends.slice(1)].map((date) => ({ text: date.text, x: date.x }));
}

/** The position of the newest session with that figure, which is the one its card shows; -1 without any. */
export const lastWith = (values: (number | null)[]) => values.findLastIndex((value) => value !== null);
