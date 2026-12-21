import { area } from 'd3-shape';
import { glowCurve } from './horizon-curve';

type Point = [number, number | null];
const draw = (points: Point[]) =>
  area<Point>()
    .defined(([, y]) => y !== null)
    .x(([x]) => x)
    .y1(([, y]) => y ?? 0)
    .y0(100)
    .curve(glowCurve({ start: 20, end: 60, width: 80, halfWeek: 5 }))(points);

describe('glowCurve', () => {
  it('reaches both edges of the screen, flat outside the first and last week', () => {
    expect(draw([[20, 50], [60, 40]])).toBe('M0,50L20,50L60,40L80,40L80,100L0,100Z');
  });

  it('at a gap goes half a week further and closes', () => {
    expect(draw([[20, 50], [30, 48], [40, null], [50, 44], [60, 40]])).toBe(
      'M0,50L20,50L30,48L35,48L35,100L0,100ZM45,44L50,44L60,40L80,40L80,100L45,100Z',
    );
  });

  it('gives a lonely week its own width', () => {
    expect(draw([[20, null], [40, 50], [60, null]])).toBe('M35,50L40,50L45,50L45,100L35,100Z');
  });
});
