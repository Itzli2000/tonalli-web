import { makeActivity } from '@/test/activity';
import { countScale, endLabelY, goalScale, hoursSteps, placeBars } from './bars-geometry';

describe('placeBars', () => {
  const placed = placeBars(makeActivity().stepsBars, 40, 340);

  it('fills the plot in order: 9 wide weeks, a space and 27 thin days', () => {
    expect(placed).toHaveLength(36);
    expect(placed[0].left).toBe(40);
    expect(placed[35].right).toBeCloseTo(340);
    expect(placed[8].right).toBeLessThan(placed[9].left);
    expect(placed[0].right - placed[0].left).toBeGreaterThan(1.5 * (placed[9].right - placed[9].left));
    for (let i = 1; i < placed.length; i++) expect(placed[i].left).toBeGreaterThanOrEqual(placed[i - 1].right - 0.001);
  });

  it('a bar without data keeps its place', () => {
    const bars = makeActivity().stepsBars.map((bar, i) => (i === 3 ? { ...bar, value: null } : bar));
    expect(placeBars(bars, 40, 340).map(({ x }) => x)).toEqual(placed.map(({ x }) => x));
  });
});

describe('countScale', () => {
  it.each([
    [2700, [1000, 2000, 3000], 3000],
    [3200, [2000, 4000], 4000],
    [700, [500, 1000], 1000],
    [3000, [1000, 2000, 3000], 3000],
    [0, [1], 1],
  ])('for %i draws %j', (max, lines, top) => {
    expect(countScale(max)).toEqual({ lines, top });
  });

  it('always has one to three lines, and nothing goes over the top', () => {
    for (let max = 1; max < 60_000; max += 137) {
      const { lines, top } = countScale(max);
      expect(lines.length).toBeGreaterThanOrEqual(1);
      expect(lines.length).toBeLessThanOrEqual(3);
      expect(top).toBeGreaterThanOrEqual(max);
    }
  });
});

describe('goalScale', () => {
  it.each([
    [10000, 5000],
    [12000, 5000],
    [6000, 2000],
  ])('with a goal of %i steps writes %i', (goal, line) => {
    expect(goalScale(goal, 12000).lines).toEqual([line]);
  });

  it.each([
    [420, 240],
    [480, 240],
    [390, 240],
  ])('with a goal of %i minutes of sleep writes a whole hour', (goal, line) => {
    expect(goalScale(goal, 500, hoursSteps).lines).toEqual([line]);
  });

  it('leaves out the line that would touch the label of the goal', () => {
    // One day of 60,000 steps leaves the goal and its half a few pixels apart.
    expect(goalScale(10000, 60000).lines).toEqual([]);
  });

  it('leaves room above the tallest bar, or above the goal when no day gets near it', () => {
    expect(goalScale(10000, 20000).top).toBeCloseTo(21600);
    expect(goalScale(10000, 3000).top).toBeCloseTo(10800);
  });
});

describe('endLabelY', () => {
  it('sits above the bars and the line under it', () => {
    expect(endLabelY([80, 60, 90], [])).toBe(54);
  });

  it('jumps over a horizontal line that would cross it', () => {
    expect(endLabelY([60], [50])).toBe(45);
    expect(endLabelY([60], [120])).toBe(54);
  });

  it('jumps over two lines in a row', () => {
    expect(endLabelY([60], [40, 50])).toBe(35);
  });
});
