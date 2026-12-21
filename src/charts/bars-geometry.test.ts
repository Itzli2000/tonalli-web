import { makeActivity } from '@/test/activity';
import { axisDates, countScale, endLabelY, goalScale, hoursSteps, placeBars } from './bars-geometry';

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

describe('placeBars by unit', () => {
  const widths = (bars: ReturnType<typeof makeActivity>['stepsBars']) => placeBars(bars, 40, 340).map(({ left, right }) => right - left);

  it.each([
    ['7 days', '7d', '2026-01-15', 7],
    ['30 days', '30d', '2026-01-15', 30],
    ['weeks of a short year', 'ytd', '2026-05-20', 20],
    ['months of a year', 'ytd', '2026-12-20', 12],
  ] as const)('gives the same width to %s', (_, key, asOf, count) => {
    const all = widths(makeActivity({ key, asOf }).stepsBars);
    expect(all).toHaveLength(count);
    for (const width of all) expect(width).toBeCloseTo(300 / count);
  });

  it('a first week of one day is still a week, as wide as the others', () => {
    const { stepsBars } = makeActivity();
    const bars = [{ ...stepsBars[0], to: stepsBars[0].from }, ...stepsBars.slice(1)];
    const placed = placeBars(bars, 40, 340);
    expect(placed[0].right - placed[0].left).toBeCloseTo(placed[1].right - placed[1].left);
    expect(placed[0].week).toBe(true);
  });
});

describe('axisDates', () => {
  const texts = (key: Parameters<typeof makeActivity>[0] extends infer O ? O extends { key?: infer K } ? K : never : never, asOf = '2026-12-20') =>
    axisDates(makeActivity({ key, asOf }).stepsBars, asOf).map(({ text }) => text);

  it('names each of the 7 days by its weekday', () => {
    expect(texts('7d')).toEqual(['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']);
  });

  it('names four of 30 days, the first and the last at the edges', () => {
    const dates = axisDates(makeActivity({ key: '30d', asOf: '2026-12-20' }).stepsBars, '2026-12-20');
    expect(dates.map(({ text }) => text)).toEqual(['21 nov', '1 dic', '11 dic', '20 dic']);
    expect(dates.map(({ place }) => place)).toEqual(['start', 'middle', 'middle', 'end']);
  });

  it('names a week by its first day, and the last one by its last day', () => {
    const dates = texts('ytd', '2026-05-20');
    expect(dates[0]).toBe('1 ene');
    expect(dates.at(-1)).toBe('20 may');
  });

  it('names five of the months of a year', () => {
    expect(texts('ytd')).toEqual(['ene', 'abr', 'jul', 'oct', 'dic']);
  });

  it('says the year of a month of another year, and where it changes', () => {
    expect(texts('all')).toEqual(['mar 2025', 'sep 2025', 'mar 2026', 'dic']);
  });

  it('names fewer months when the ones with a year would touch', () => {
    const bars = makeActivity({ key: 'all', asOf: '2026-12-20' }).stepsBars;
    expect(axisDates(bars, '2026-12-20', 300).map(({ text }) => text)).toEqual(['mar 2025', 'oct 2025', 'may 2026', 'dic']);
    expect(axisDates(bars, '2026-12-20', 230).map(({ text }) => text)).toEqual(['mar 2025', 'feb 2026', 'dic']);
  });

  it('in 90 days names the first week, the first day and the last day, as before', () => {
    expect(texts('90d', '2026-01-15')).toEqual(['18 oct', '20 dic', '15 ene']);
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
