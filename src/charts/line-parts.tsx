import { Curve, type CurveProps } from 'recharts';

/*
 * What the charts share.
 */

/**
 * Recharts makes its layers focusable, so a tap would outline them. Only the chart itself takes the focus.
 * The guide of shadcn has the color of the borders, which is lost over the marks. The last dot can need a
 * little of the padding of the card.
 */
export const chartClass =
  'absolute inset-0 aspect-auto [&_.recharts-curve.recharts-tooltip-cursor]:stroke-muted-foreground [&_.recharts-surface]:overflow-visible [&_g]:outline-hidden';

/** Text that can have a mark or a line of the scale behind it. */
export const haloClass = 'stroke-card stroke-4 [paint-order:stroke]';

/** For Line: the style of a line of data, which Recharts does not move. */
export const lineStyle = {
  type: 'linear',
  strokeWidth: 2.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  dot: false,
  isAnimationActive: false,
} as const;

/**
 * The shape of a Line: a wider curve separates it from what is behind, and `clipId` uncovers it. The line goes
 * from the point before to the point after the positions `joined`, which have no value.
 */
export const lineShape = (clipId?: string, joined?: Set<number>) =>
  function HaloLine({ points, ...props }: CurveProps) {
    const curve = { ...props, points: joined ? points?.filter((_, index) => !joined.has(index)) : points };
    return (
      // Line sets its own clipPath, so ours goes on a group.
      <g clipPath={clipId && `url(#${clipId})`}>
        <Curve {...curve} className="" stroke="var(--card)" strokeWidth={6} />
        <Curve {...curve} />
      </g>
    );
  };

/** One figure of what is being read in a chart. */
export function Reading({ name, text }: { name: string; text: string | null }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="font-medium tabular-nums">{text ?? 'Sin datos'}</dd>
    </div>
  );
}
