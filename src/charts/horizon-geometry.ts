/*
 * Where everything goes in the horizon, in pixels from the top left corner. The sizes are the ones
 * of the approved images (tonalli-api docs/specs/2026-12-21-horizonte-2-design.md, section 3).
 */

/** Room above the limit line for its label. */
const TOP = 30;
/** The last week stops before the text margin, so its halo stays near it. */
const LAST_WEEK_INSET = 6;
/** Less than this between the limit and the last week is no place for a text. */
const MIN_GAP = 36;
/** Fewer weeks than this are not a trend yet. */
const MIN_WEEKS = 3;

/**
 * `spread` is the most the weight and the limit can take, `perKg` the most a kilo can (so a flat
 * month is not a mountain), and `crest` how far below the top the highest week is above the limit.
 */
const PHONE = { spread: 81, perKg: 45, crest: 16 };
const DESKTOP = { spread: 109, perKg: 60, crest: 21 };
const DESKTOP_HEIGHT = 220;

export interface HorizonInput {
  /** One per week; null is a week without weigh-ins. */
  values: (number | null)[];
  /** null without a limit. */
  limitKg: number | null;
  /** null without a limit or without a weight. */
  marginKg: number | null;
  width: number;
  height: number;
  /** From the edge of the drawing to where text can start. */
  inset: number;
}

export interface Gap {
  from: number;
  to: number;
  /** Nothing was weighed before it. */
  before: boolean;
}

/** Consecutive weeks without weigh-ins, by position. */
export function gapsOf(values: (number | null)[]): Gap[] {
  const gaps: Gap[] = [];
  values.forEach((value, week) => {
    if (value !== null) return;
    const last = gaps.at(-1);
    if (last?.to === week - 1) last.to = week;
    else gaps.push({ from: week, to: week, before: week === 0 });
  });
  return gaps;
}

const month = new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' });

/** The first Monday of each month. The first label is left out when the next one would touch it. */
export function monthTicks(mondays: string[]): { week: number; label: string }[] {
  const ticks = mondays.flatMap((day, week) =>
    week === 0 || day.slice(0, 7) !== mondays[week - 1].slice(0, 7)
      ? [{ week, label: month.format(new Date(day)).replace('.', '') }]
      : [],
  );
  return ticks.length > 1 && ticks[1].week < 2 ? ticks.slice(1) : ticks;
}

export function horizonGeometry({ values, limitKg: limit, marginKg: margin, width, height, inset }: HorizonInput) {
  const size = height > DESKTOP_HEIGHT ? DESKTOP : PHONE;
  const known = values.flatMap((value, week) => (value === null ? [] : [{ week, value }]));
  // Without a limit the highest week takes its place at the top.
  const limitKg = limit ?? Math.max(...(known.length ? known.map(({ value }) => value) : [0]));
  const marginKg = margin ?? 0;
  const kilos = [limitKg, ...known.map(({ value }) => value)];
  const highest = Math.max(...kilos);
  const range = highest - Math.min(...kilos);
  const perKg = range === 0 ? size.perKg : Math.min(size.perKg, size.spread / range);

  const limitY = highest > limitKg ? TOP + size.crest + (highest - limitKg) * perKg : TOP;
  const y = (kg: number) => limitY + (limitKg - kg) * perKg;
  const kgAt = (pixel: number) => limitKg - (pixel - limitY) / perKg;

  const right = width - inset;
  const weekWidth = (right - LAST_WEEK_INSET - inset) / Math.max(values.length - 1, 1);
  const x = (week: number) => inset + week * weekWidth;

  const first = known.at(0);
  const last = known.at(-1);
  const few = known.length < MIN_WEEKS;
  const startsAbove = first !== undefined && first.value > limitKg;

  return {
    x,
    y,
    weekWidth,
    limitY,
    /** For the vertical axis: the kilos at the bottom and at the top edge. */
    domain: [kgAt(height), kgAt(0)] as [number, number],
    limitLabelY: startsAbove ? limitY + 18 : limitY - 9,
    marginY: marginBaseline(),
    few,
    /** The weight the line starts from. With few weeks the figure on top already says it. */
    first: few || !first ? null : { value: first.value, x: x(first.week), y: y(first.value) + (firstGoesAbove() ? -10 : 20) },
  };

  function firstGoesAbove(): boolean {
    const next = first && values[first.week + 1];
    return startsAbove || (first !== undefined && typeof next === 'number' && y(next) - y(first.value) > 14);
  }

  /** The baseline of the margin text, which ends at the right margin. */
  function marginBaseline(): number {
    const besideLimitLabel = limitY - 9;
    if (!last) return besideLimitLabel;
    const lastY = y(last.value);
    // The weeks the text covers: it is about 143 px wide above the limit and 118 px below it.
    const firstCovered = Math.floor((right - (marginKg < 0 ? 143 : 118) - inset) / weekWidth);
    const covered = known.filter(({ week }) => week >= firstCovered).map(({ value }) => y(value));

    if (marginKg < 0) {
      const lowestLine = Math.max(...covered);
      const underLimit = limitY + 19;
      return (lowestLine + 9 > underLimit ? lowestLine + 16 : underLimit) + 5;
    }
    const middle = (limitY + lastY) / 2;
    if (lastY - limitY >= MIN_GAP && Math.min(...covered) >= middle + 12) return middle + 5;
    // The halo of the last dot is 11 px around it.
    return Math.min(besideLimitLabel, lastY - 16);
  }
}
