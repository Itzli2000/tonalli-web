import type { Body } from '@/api/body';
import { daysBetween, formatDay } from '@/dates';
import { CHARACTER } from './weekly-line-geometry';

type Stage = Pick<Body['stages'][number], 'id' | 'name' | 'startsOn' | 'endsOn'>;

/** One stage on the chart, in pixels. */
export interface PlacedStage {
  id: string;
  name: string;
  /** The name, cut with "…" when it is longer than its band; null without room for it. */
  text: string | null;
  left: number;
  right: number;
  /** It started before the chart: its left side is straight. */
  cutBefore: boolean;
  /** It goes on after the chart, or it is open: its right side is straight. */
  continues: boolean;
}

/** Inside a band, at each side of its name. */
export const STAGE_PADDING = 8;
/** Fewer letters than this before "…" say nothing. */
const FEWEST_LETTERS = 3;

/**
 * The stages on the time scale of a chart by weeks, or by days with `pointDays` 1. Point `i` goes from
 * `i − 0.5` to `i + 0.5`, and a day is placed inside its week, as the gaps are. `dates` are the first day of
 * each point; `x` turns a point into pixels; `clip` is what is drawn.
 */
export function placeStages(stages: Stage[], dates: string[], x: (point: number) => number, clip: [number, number], pointDays = 7): PlacedStage[] {
  // The position of the start of a day, in points.
  const at = (day: string) => daysBetween(dates[0], day) / pointDays - 0.5;
  const end = at(dates.at(-1)!) + 1;
  return stages.flatMap(({ id, name, startsOn, endsOn }) => {
    const from = at(startsOn);
    // The last day counts whole.
    const to = endsOn === null ? Infinity : at(endsOn) + 1 / pointDays;
    if (to <= -0.5 || from >= end) return [];
    const left = Math.max(clip[0], x(from));
    const right = Math.min(clip[1], to >= end ? Infinity : x(to));
    return [{ id, name, text: fitName(name, right - left), left, right, cutBefore: from < -0.5 || x(from) < clip[0], continues: to >= end || x(to) > clip[1] }];
  });
}

/** The whole name, or its start and "…", in a band so wide. */
function fitName(name: string, width: number): string | null {
  const letters = Math.floor((width - 2 * STAGE_PADDING) / CHARACTER);
  if (name.length <= letters) return name;
  if (letters - 1 < FEWEST_LETTERS) return null;
  return `${name.slice(0, letters - 1).trimEnd()}…`;
}

/**
 * What the chart says about its stages: every name with its dates for the screen readers, and the
 * name of the last one when its band has no room for it.
 */
export function stagesText(stages: Stage[], placed: PlacedStage[], today: string) {
  const day = (date: string) => (date.slice(0, 4) === today.slice(0, 4) ? formatDay(date) : `${formatDay(date)} de ${date.slice(0, 4)}`);
  const description =
    stages.length > 0
      ? `Etapas: ${stages
          .map(({ name, startsOn, endsOn }) => (endsOn === null ? `${name}, desde el ${day(startsOn)}` : `${name}, del ${day(startsOn)} al ${day(endsOn)}`))
          .join('; ')}.`
      : null;
  const last = placed.at(-1);
  return { description, note: last && last.text === null ? `La última es ${last.name}.` : null };
}
