import { addDays, formatRange, formatShortDay } from './dates';

/** The first and the last day of a gap. */
interface Run {
  from: string;
  to: string;
}

/** More gaps than this are summed up: a list of dates would fill the screen. */
const MAX_LISTED = 3;

/** Every day of the gaps, in order. */
export function daysOf(gaps: Run[]): string[] {
  return gaps.flatMap(({ from, to }) => {
    const days = [];
    for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
    return days;
  });
}

/** Consecutive days together. */
export function runsOf(days: string[]): Run[] {
  const runs: Run[] = [];
  for (const day of days) {
    const last = runs.at(-1);
    if (last && addDays(last.to, 1) === day) last.to = day;
    else runs.push({ from: day, to: day });
  }
  return runs;
}

/** "14 al 22 oct", "21 y 22 nov" for two days and "9 dic" for one. */
function describeRun({ from, to }: Run): string {
  if (from === to) return formatShortDay(from);
  const range = formatRange(from, to, formatShortDay);
  return addDays(from, 1) === to ? range.replace(' al ', ' y ') : range;
}

const list = new Intl.ListFormat('es-MX', { type: 'conjunction' });

/**
 * The dates of the days without data: "14 al 22 oct y 9 dic", or how many they are when the list
 * would be long. `more` is for days that add to others already named.
 */
export function describeDays(days: string[], { unit = 'días', more = false } = {}): string {
  const runs = runsOf(days);
  if (runs.length <= MAX_LISTED) {
    const texts = runs.map(describeRun);
    // A second "y" would mix the two days of a gap with the next gap.
    return texts.some((text) => text.includes(' y ')) ? texts.join(', ') : list.format(texts);
  }
  const count = `${days.length} ${unit}${more ? ' más' : ''}`;
  if (runs.length === days.length) return `${count} ${unit === 'noches' ? 'sueltas' : 'sueltos'}`;
  const size = ({ from, to }: Run) => Date.parse(to) - Date.parse(from);
  const longest = runs.reduce((best, run) => (size(run) >= size(best) ? run : best));
  return `${count} en ${runs.length} periodos, el más largo del ${formatRange(longest.from, longest.to, formatShortDay)}`;
}
