/*
 * The scale and the texts of the charts with lines. The sizes are the ones of the approved images
 * (tonalli-api docs/specs/2026-12-21-m6b-design.md, section 6).
 */

/** The parts of the height that stay free: above for the texts, under for the name of the gaps. */
const ROOM_ABOVE = 0.2;
const ROOM_UNDER = 0.25;
/** The data never takes less than this, in kilos or points, so a flat month is not a mountain. */
const MIN_RANGE = 1;
/** A line closer than this to the limit would touch its text, and to the axis would look double. */
const NEAR_LIMIT = 1 / 8;
const NEAR_AXIS = 1 / 20;
const STEPS = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200];

/** The widest a character of the 12 px text gets. */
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

interface Point {
  x: number;
  y: number;
}

/** Where a text goes: `y` is its baseline. */
export interface Label extends Point {
  textAnchor: 'start' | 'end';
}

/** The first of these places where no line passes through the text; null breaks a line. */
export function placeLabel(text: string, places: Label[], lines: (Point | null)[]): Label {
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
  return places.find(isFree) ?? places[0];
}

/** At most this many dates under a chart by weeks: more would touch at 320 px. */
const DATES = 4;

/** What a date like "16 nov" needs between its week and the next one. */
const DATE_ROOM = 6 * CHARACTER * 1.5;

/**
 * The weeks that have their date: evenly spread from the first, and the last one always.
 * A spread week too close to the last is left out, so two dates never touch.
 * With `weekWidth`, as in 7 d, every week has its date when there is room for it.
 */
export function namedWeeks(count: number, weekWidth?: number): number[] {
  return spreadIndexes(count, weekWidth !== undefined && weekWidth >= DATE_ROOM ? count : DATES);
}

/** At most `most` of `count` places, evenly spread from the first, and the last one always; none too close to the last. */
export function spreadIndexes(count: number, most: number): number[] {
  const last = count - 1;
  const step = Math.max(1, Math.ceil(last / Math.max(most - 1, 1)));
  const spread = Array.from({ length: Math.ceil(last / step) }, (_, i) => i * step).filter((index) => index === 0 || last - index >= step * 0.6);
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
