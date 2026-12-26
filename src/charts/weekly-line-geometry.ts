/*
 * The scale and the texts of the charts with lines. The sizes are the ones of the approved images
 * (tonalli-api docs/specs/2026-12-21-m6b-design.md, section 6).
 */
import { gapsOf } from './horizon-geometry';

/** The parts of the height that stay free: above for the texts, under for the name of the gaps. */
const ROOM_ABOVE = 0.2;
const ROOM_UNDER = 0.25;
/** The data never takes less than this, in kilos or points, so a flat month is not a mountain. */
const MIN_RANGE = 1;
/** A line closer than this to the limit would touch its text, and to the axis would look double. */
const NEAR_LIMIT = 1 / 8;
const NEAR_AXIS = 1 / 20;
const STEPS = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200];

/** The width counted for a character of the 12 px text. A few dates are a little wider, as "may 2030" with 7.13: the space between dates absorbs it. */
export const CHARACTER = 6.8;
/** Between a text and the line. */
const MARGIN = 4;

/** A scale around the data and the limit, with 1 to 3 round lines. It does not start at 0, and never goes under it. */
export function lineScale(values: number[], limit: number | null) {
  const shown = limit === null ? values : [...values, limit];
  const lowest = Math.min(...shown);
  const highest = Math.max(...shown);
  const range = Math.max(highest - lowest, MIN_RANGE);
  const height = range / (1 - ROOM_ABOVE - ROOM_UNDER);
  const bottom = Math.max(0, (lowest + highest - range) / 2 - height * ROOM_UNDER);
  const top = bottom + height;

  const linesEvery = (step: number) => {
    const first = Math.ceil((bottom + height * NEAR_AXIS) / step);
    const count = Math.max(0, Math.ceil(top / step) - first);
    return Array.from({ length: count }, (_, i) => (first + i) * step).filter(
      (line) => limit === null || Math.abs(line - limit) >= height * NEAR_LIMIT,
    );
  };
  const step = STEPS.find((size) => linesEvery(size).length <= 3) ?? height;
  return { bottom, top, lines: linesEvery(step) };
}

/** By days, a gap of this many days or more breaks the line, as a whole week without data does by weeks. */
const LONG_GAP = 7;

/**
 * What the gaps do to the line. By weeks all of them are `open`: they break it and are hatched. By days only
 * the long ones are; the line goes over a shorter one, whose positions are `joined`, from the day before it to
 * the day after it. At the ends of the period there is no such day, so a short gap there is neither.
 */
export function lineGaps(values: (number | null)[], byDays: boolean) {
  const gaps = gapsOf(values);
  const isOpen = ({ from, to }: { from: number; to: number }) => !byDays || to - from + 1 >= LONG_GAP;
  const between = gaps.filter((gap) => !isOpen(gap) && gap.from > 0 && gap.to < values.length - 1);
  return {
    open: gaps.filter(isOpen),
    joined: new Set(between.flatMap(({ from, to }) => Array.from({ length: to - from + 1 }, (_, i) => from + i))),
  };
}

interface Point {
  x: number;
  y: number;
}

/** Where a text goes: `y` is its baseline. */
export interface Label extends Point {
  textAnchor: 'start' | 'end';
}

/** The first of these places where no line passes through the text, or null without any; a null point breaks a line. */
export function findPlace(text: string, places: Label[], lines: (Point | null)[]): Label | null {
  const width = text.length * CHARACTER;
  const isFree = ({ x, y, textAnchor }: Label) => {
    const left = (textAnchor === 'start' ? x : x - width) - MARGIN;
    const right = left + width + 2 * MARGIN;
    return !lines.some((point, i) => {
      if (!point) return false;
      const from = lines[i - 1] ?? point;
      if (point.x < left || from.x > right) return false;
      // The part of the line that is over the text.
      const slope = point.x === from.x ? 0 : (point.y - from.y) / (point.x - from.x);
      const heights = [Math.max(from.x, left), Math.min(point.x, right)].map((at) => from.y + (at - from.x) * slope);
      return Math.max(...heights) > y - 10 - MARGIN && Math.min(...heights) < y + 3 + MARGIN;
    });
  };
  return places.find(isFree) ?? null;
}

/** The same for a text that is always written: without a free place it takes the first one. */
export function placeLabel(text: string, places: Label[], lines: (Point | null)[]): Label {
  return findPlace(text, places, lines) ?? places[0];
}

/** At most this many dates under a chart by weeks, unless every week has room for its own. */
const DATES = 4;
/** Between two dates. */
const DATE_SPACE = 6;

/**
 * The weeks that have their date: the first, the last and as many between them as fit, evenly spread.
 * `longestDate` is in characters. Two dates need one and a half between their weeks, and not one,
 * because the first starts at its week and the last ends at its own, while the others are centered.
 */
export function namedWeeks(count: number, weekWidth: number, longestDate: number): number[] {
  const room = (longestDate * CHARACTER * 1.5 + DATE_SPACE) / weekWidth;
  if (room <= 1) return spreadIndexes(count, count);
  return spreadIndexes(count, Math.min(DATES, Math.floor((count - 1) / room) + 1), room);
}

/**
 * At most `most` of `count` places, evenly spread from the first, and the last one always; none too
 * close to the last, or closer to it than `room` places.
 */
export function spreadIndexes(count: number, most: number, room = 0): number[] {
  const last = count - 1;
  const step = Math.max(1, Math.ceil(last / Math.max(most - 1, 1)));
  const spread = Array.from({ length: Math.ceil(last / step) }, (_, i) => i * step).filter((index) => index === 0 || last - index >= Math.max(step * 0.6, room));
  return last > 0 ? [...spread, last] : [0];
}

/** Under the plot, the room of the dates; and under them, the row of the stages. */
export const DATES_ROOM = 22;
export const STAGES_ROW = 30;
/** The height of a chart with the row of the stages, in pixels: `h-63`. */
export const WITH_STAGES_HEIGHT = 252;

/**
 * The room under the plot. With stages it has their row; a chart without them keeps the row empty
 * only when it was made as tall as one with them, so the dates of two charts side by side line up.
 */
export function footHeight({ stages, keepRow, height }: { stages: boolean; keepRow: boolean; height: number }): number {
  return DATES_ROOM + (stages || (keepRow && height >= WITH_STAGES_HEIGHT) ? STAGES_ROW : 0);
}
