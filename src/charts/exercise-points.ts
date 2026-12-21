import type { Exercise } from '@/api/exercise';
import { addDays, formatMonth, formatPastDay, formatShortDay, formatShortMonth, formatShortPastDay, formatShortPastRange, weekStart } from '@/dates';
import { sessionDates } from './session-axis';

/** One mark of the charts of an exercise: a session, or the best of a week or a month. */
export type ExercisePoint = Exercise['points'][number];

const nextMonth = (day: string) => {
  const [year, month] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
};
const empty = (unit: ExercisePoint['unit'], from: string, to: string): ExercisePoint => ({
  unit, from, to, oneRepMaxKg: null, heaviestKg: null, volumeKg: null, isRecord: false,
});

/**
 * The points with an empty slot in each week or month without sessions, so a line breaks there and the bars
 * leave its space (B3). Sessions keep their order without gaps.
 */
export function slotsOf(points: ExercisePoint[]): ExercisePoint[] {
  const slots: ExercisePoint[] = [];
  points.forEach((point, i) => {
    slots.push(point);
    const next = points[i + 1];
    if (!next || point.unit === 'session') return;
    if (point.unit === 'month') {
      for (let from = nextMonth(point.from); from.slice(0, 7) < next.from.slice(0, 7); from = nextMonth(from)) {
        slots.push(empty('month', from, addDays(nextMonth(from), -1)));
      }
    } else {
      for (let from = addDays(weekStart(point.from), 7); from < weekStart(next.from); from = addDays(from, 7)) {
        slots.push(empty('week', from, addDays(from, 6)));
      }
    }
  });
  return slots;
}

/** What a mark is, for its label: "5 de enero", "5 al 11 ene" or "marzo", each with its year when it is another one. */
export function pointLabel({ unit, from, to }: ExercisePoint, today: string): string {
  if (unit === 'session') return formatPastDay(from, today);
  if (unit === 'week') return formatShortPastRange({ from, to }, today);
  return formatMonth(from.slice(0, 7), from.slice(0, 4) !== today.slice(0, 4));
}

/** "en diciembre", "del 14 al 20 dic" or the day of a session, under the figure of a card. */
export function pointWhen(point: ExercisePoint, today: string): string {
  if (point.unit === 'month') return `en ${pointLabel(point, today)}`;
  if (point.unit === 'week') return `del ${pointLabel(point, today)}`;
  return formatShortPastDay(point.from, today);
}

/** The dates under the charts: days for sessions, months for weeks and months. A year shows at the ends and at January. */
export function pointDates(points: ExercisePoint[], x: (point: number) => number, left: number, right: number, today: string) {
  const days = points.map(({ from }) => from);
  const years = new Set(days.map((day) => day.slice(0, 4)));
  const otherYear = years.size > 1 || !years.has(today.slice(0, 4));
  const withYear = (text: string, day: string) => (otherYear ? `${text} ${day.slice(0, 4)}` : text);
  if (points[0]?.unit === 'session') {
    return sessionDates(days, x, left, right, { end: (day) => (day.slice(0, 4) === today.slice(0, 4) ? formatShortDay(day) : withYear(formatShortDay(day), day)) });
  }
  return sessionDates(days, x, left, right, {
    end: (day) => withYear(formatShortMonth(day), day),
    middle: (day, before) => {
      if (day.slice(0, 7) === before.slice(0, 7)) return null;
      return day.slice(5, 7) === '01' ? withYear(formatShortMonth(day), day) : formatShortMonth(day);
    },
    first: (day) => otherYear && day.slice(5, 7) === '01',
  });
}

/** For a screen reader: "1 sesión", "12 semanas" or "8 meses". */
export function countOf(unit: ExercisePoint['unit'], count: number): string {
  const names = { session: ['sesión', 'sesiones'], week: ['semana', 'semanas'], month: ['mes', 'meses'] }[unit];
  return `${count} ${names[count === 1 ? 0 : 1]}`;
}


/** "del 20 de octubre al 3 de noviembre", or "de marzo de 2025 a diciembre" for weeks and months. */
export function fromTo(first: ExercisePoint, last: ExercisePoint, today: string): string {
  const [from, to] = [pointLabel(first, today), pointLabel(last, today)];
  return first.unit === 'session' ? `del ${from} al ${to}` : `de ${from} a ${to}`;
}
