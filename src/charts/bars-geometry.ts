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

/** Splits the plot between the bars, in order. A week is wider than a day, and a null bar keeps its place. */
export function placeBars<Bar extends { from: string; to: string }>(bars: Bar[], left: number, right: number) {
  const isWeek = ({ from, to }: Bar) => from !== to;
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
