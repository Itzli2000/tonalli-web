import { formatShortDay, formatShortMonth } from '@/dates';
import { CHARACTER } from './weekly-line-geometry';

/** Between two dates. */
const SPACE = 6;

/**
 * The dates under a chart with one mark per session: the first and the last day, and each month at its
 * first session. Every text is centered on its mark, inside the plot, and one that would touch another is left out.
 */
export function sessionDates(
  days: string[],
  x: (session: number) => number,
  left: number,
  right: number,
  {
    end = formatShortDay,
    middle = (day: string, before: string) => (day.slice(0, 7) === before.slice(0, 7) ? null : formatShortMonth(day)),
    first = () => false,
  }: {
    /** The text of the first and the last day. */
    end?: (day: string) => string;
    /** The text of a mark between them, or null for none. */
    middle?: (day: string, before: string) => string | null;
    /** Marks that take their place before the others, such as a January with its year. */
    first?: (day: string) => boolean;
  } = {},
) {
  const place = (text: string, session: number) => {
    const half = (text.length * CHARACTER) / 2;
    return { text, x: Math.min(Math.max(x(session), left + half), right - half), half };
  };
  const last = days.length - 1;
  const ends = [place(end(days[0]), 0), ...(last > 0 ? [place(end(days[last]), last)] : [])];
  const shown = ends.slice(0, 1);
  const isFree = (date: (typeof ends)[number]) =>
    [...shown, ...ends].every((other) => Math.abs(date.x - other.x) >= date.half + other.half + SPACE);
  const between = Array.from({ length: Math.max(last - 1, 0) }, (_, i) => i + 1);
  for (const i of [...between.filter((i) => first(days[i])), ...between.filter((i) => !first(days[i]))]) {
    const text = middle(days[i], days[i - 1]);
    if (text === null) continue;
    const month = place(text, i);
    if (isFree(month)) shown.push(month);
  }
  return [...shown.sort((a, b) => a.x - b.x), ...ends.slice(1)].map((date) => ({ text: date.text, x: date.x }));
}

/** The position of the newest session with that figure, which is the one its card shows; -1 without any. */
export const lastWith = (values: (number | null)[]) => values.findLastIndex((value) => value !== null);
