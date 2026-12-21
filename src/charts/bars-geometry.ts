import { formatShortDay, formatShortMonth } from '@/dates';
import { spreadIndexes } from './weekly-line-geometry';

/*
 * Where everything goes in the charts of Actividad. The sizes are the ones of the approved images
 * (tonalli-api docs/specs/2026-12-21-horizonte-2-design.md, section 4).
 */

/** The room of a week and of the space after the last one, when a day takes 1. */
const WEEK = 1.85;
const SPACE = 1.5;
/** Two labels closer than this part of the height would touch: 20 px of 140. */
const TOUCHING = 1 / 7;

/** With a goal no line marks the top of the plot, so the tallest bar stays a little under it. */
const HEADROOM = 1.08;

type Unit = 'day' | 'week' | 'month';

/**
 * Splits the plot between the bars, in order, by their unit. Among days a week is wider, as in 90 d;
 * bars of one unit share the width. A null bar keeps its place.
 */
export function placeBars<Bar extends { from: string; to: string; unit: Unit }>(bars: Bar[], left: number, right: number) {
  const isWeek = ({ unit }: Bar) => unit === 'week';
  const weeks = bars.filter(isWeek).length;
  const days = bars.length - weeks;
  const space = weeks && days ? SPACE : 0;
  const unit = (right - left) / (weeks * WEEK + space + days);
  let x = left;
  return bars.map((bar, i) => {
    if (i > 0 && isWeek(bars[i - 1]) && !isWeek(bar)) x += space * unit;
    const start = x;
    x += (isWeek(bar) ? WEEK : 1) * unit;
    return { ...bar, week: isWeek(bar), left: start, right: x, x: (start + x) / 2 };
  });
}

/** A date under the bars: at the left edge of its bar, in its middle or at its right edge. */
export interface AxisDate {
  index: number;
  text: string;
  place: 'start' | 'middle' | 'end';
}

const shortWeekday = new Intl.DateTimeFormat('es-MX', { weekday: 'short', timeZone: 'UTC' });

/**
 * The dates under the bars. Up to 7 days each say their weekday. In 90 d, the first week, the first day
 * and the last day, as before M7. Otherwise four dates spread, or five months, with the year when it is
 * not the one of `today` or when it changes from the date before. With `plotWidth`, fewer when they would touch.
 */
export function axisDates(bars: { from: string; to: string; unit: Unit }[], today: string, plotWidth = Infinity): AxisDate[] {
  const last = bars.length - 1;
  if (bars.every(({ unit }) => unit === 'day') && bars.length <= 7) {
    return bars.map(({ from }, index) => ({ index, text: shortWeekday.format(new Date(from)).replace('.', ''), place: 'middle' }));
  }
  const firstDay = bars.findIndex(({ unit }) => unit === 'day');
  if (bars[0].unit === 'week' && firstDay > 0) {
    return [
      { index: 0, text: formatShortDay(bars[0].from), place: 'start' },
      { index: firstDay, text: formatShortDay(bars[firstDay].from), place: 'start' },
      { index: last, text: formatShortDay(bars[last].to), place: 'end' },
    ];
  }
  const months = bars[0].unit === 'month';
  // Fewer dates when they would touch: a month with its year is wide.
  for (let most = months ? 5 : 4; most > 2; most--) {
    const dates = spreadDates(bars, today, most);
    if (fits(dates, bars.length, plotWidth)) return dates;
  }
  return spreadDates(bars, today, 2);
}

/** The widest a character of the 12 px text gets, and the least room between two dates. */
const CHARACTER = 6.8;
const DATE_GAP = 8;

function spreadDates(bars: { from: string; to: string; unit: Unit }[], today: string, most: number): AxisDate[] {
  const last = bars.length - 1;
  const months = bars[0].unit === 'month';
  const thisYear = today.slice(0, 4);
  let year = thisYear;
  return spreadIndexes(bars.length, most).map((index) => {
    const day = index === last ? bars[index].to : bars[index].from;
    const text = months ? formatShortMonth(day) : formatShortDay(day);
    const withYear = day.slice(0, 4) !== thisYear || day.slice(0, 4) !== year;
    year = day.slice(0, 4);
    return { index, text: withYear ? `${text} ${year}` : text, place: index === 0 ? 'start' : index === last ? 'end' : 'middle' };
  });
}

/** Whether no two dates touch, with bars of one width over `plotWidth` pixels. */
function fits(dates: AxisDate[], count: number, plotWidth: number): boolean {
  const spans = dates.map(({ index, text, place }) => {
    const width = text.length * CHARACTER;
    const left = place === 'start' ? (index / count) * plotWidth : place === 'end' ? ((index + 1) / count) * plotWidth - width : ((index + 0.5) / count) * plotWidth - width / 2;
    return [left, left + width];
  });
  if (!Number.isFinite(plotWidth)) return true;
  return spans.every(([left], i) => i === 0 || left - spans[i - 1][1] >= DATE_GAP);
}

export interface Scale {
  /** The value at the top of the plot. */
  top: number;
  /** The reference lines, without the goal. */
  lines: number[];
}

/** 1, 2, 5, 10, 20, 50... */
const roundSteps = Array.from({ length: 18 }, (_, i) => [1, 2, 5][i % 3] * 10 ** Math.floor(i / 3));
/** 1, 2, 4 and 8 hours, in minutes. */
export const hoursSteps = [60, 120, 240, 480];

/** From one to three round lines, the last one at the top. */
export function countScale(max: number): Scale {
  const highest = Math.max(max, 1);
  const step = roundSteps.find((size) => highest / size <= 3) ?? highest;
  const count = Math.ceil(highest / step);
  return { top: count * step, lines: Array.from({ length: count }, (_, i) => (i + 1) * step) };
}

/** The goal is the main line; the other one is the round number nearest to its half. */
export function goalScale(goal: number, max: number, steps = roundSteps): Scale {
  const top = Math.max(goal, max) * HEADROOM;
  const half = steps.reduce((best, step) => (Math.abs(step - goal / 2) < Math.abs(best - goal / 2) ? step : best));
  return { top, lines: (goal - half) / top < TOUCHING ? [] : [half] };
}

/**
 * The baseline of the text at the end of the line: above every mark it covers, and never crossed
 * by a horizontal line. All in pixels from the top.
 */
export function endLabelY(marks: number[], lines: number[]): number {
  let y = Math.min(...marks) - 6;
  for (const line of [...lines].sort((a, b) => b - a)) {
    if (line > y - 10 && line < y + 4) y = line - 5;
  }
  return y;
}
