import { curveMonotoneX, type CurveFactory } from 'd3-shape';

interface GlowEdges {
  /** Where the first and the last week are. */
  start: number;
  end: number;
  width: number;
  halfWeek: number;
}

/**
 * The curve of the light under the line. The line ends at a week, but the light goes on, flat, to
 * the edge of the screen, or half a week further when there is a gap next to it. Recharts takes any
 * d3 curve, so the area keeps its data and only its outline is longer.
 */
export function glowCurve({ start, end, width, halfWeek }: GlowEdges): CurveFactory {
  return (context) => {
    let top: [number, number][] = [];
    let base: [number, number][] = [];
    let points = top;
    return {
      areaStart() {
        top = [];
        base = [];
      },
      // d3 sends the top of an area as one line and its base as another.
      lineStart() {
        points = top.length === 0 ? top : base;
      },
      point(x, y) {
        points.push([x, y]);
      },
      lineEnd() {},
      areaEnd() {
        const [firstX, firstY] = top[0];
        const [lastX, lastY] = top[top.length - 1];
        const left = firstX < start + 1 ? 0 : firstX - halfWeek;
        const right = lastX > end - 1 ? width : lastX + halfWeek;
        const bottom = base[0][1];
        context.moveTo(left, firstY);
        // From here the same curve as the line, joined to the flat start instead of moving to it.
        const line = curveMonotoneX({
          moveTo: (x: number, y: number) => context.lineTo(x, y),
          lineTo: (x: number, y: number) => context.lineTo(x, y),
          bezierCurveTo: context.bezierCurveTo.bind(context),
          closePath() {},
        } as typeof context);
        line.lineStart();
        top.forEach(([x, y]) => line.point(x, y));
        line.lineEnd();
        context.lineTo(right, lastY);
        context.lineTo(right, bottom);
        context.lineTo(left, bottom);
        context.closePath();
      },
    };
  };
}
