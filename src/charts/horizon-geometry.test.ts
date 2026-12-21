import { gapsOf, horizonGeometry, monthTicks, type HorizonInput } from './horizon-geometry';

const PHONE = { width: 390, height: 196, inset: 24 };
const falling = [81.6, 81.5, 81.2, 81.3, 81, 80.9, 81, 80.6, 80.5, 80.6, 80.2, 80.1];
const rising = [81, 81.1, 81.3, 81.2, 81.5, 81.6, 81.8, 81.9, 82, 82.2, 82.3, 82.4];
const flat = (value: number) => Array<number>(12).fill(value);

const geometry = (values: (number | null)[], marginKg: number, changes: Partial<HorizonInput> = {}) =>
  horizonGeometry({ values, marginKg, limitKg: 82, ...PHONE, ...changes });

describe('gapsOf', () => {
  it('groups consecutive weeks without weigh-ins', () => {
    expect(gapsOf([81, null, null, 81, null, 81])).toEqual([
      { from: 1, to: 2, before: false },
      { from: 4, to: 4, before: false },
    ]);
  });

  it('knows the gap that comes before the first weigh-in', () => {
    expect(gapsOf([null, null, 81, null])).toEqual([
      { from: 0, to: 1, before: true },
      { from: 3, to: 3, before: false },
    ]);
  });

  it('a series without weigh-ins is one gap, and a full one has none', () => {
    expect(gapsOf([null, null])).toEqual([{ from: 0, to: 1, before: true }]);
    expect(gapsOf([81, 81])).toEqual([]);
  });
});

describe('monthTicks', () => {
  const weeks = (first: string, count = 12) =>
    Array.from({ length: count }, (_, i) => new Date(Date.parse(first) + i * 7 * 86_400_000).toISOString().slice(0, 10));

  it('marks the first Monday of each month', () => {
    expect(monthTicks(weeks('2025-10-06'))).toEqual([
      { week: 0, label: 'oct' },
      { week: 4, label: 'nov' },
      { week: 8, label: 'dic' },
    ]);
  });

  it('leaves out a first month whose label would touch the next one', () => {
    expect(monthTicks(weeks('2026-09-28'))).toEqual([
      { week: 1, label: 'oct' },
      { week: 5, label: 'nov' },
      { week: 10, label: 'dic' },
    ]);
  });
});

describe('horizonGeometry: the scale', () => {
  it('puts the first week on the text margin and the last one 6 px before the other margin', () => {
    const { x } = geometry(falling, 1.9);
    expect(x(0)).toBe(24);
    expect(x(11)).toBe(360);
  });

  it('below the limit the limit line is the top of the drawing', () => {
    const { y, limitY } = geometry(falling, 1.9);
    expect(limitY).toBe(30);
    expect(y(81.6)).toBeCloseTo(47, 0);
    expect(y(80.1)).toBeCloseTo(111, 0);
  });

  it('above the limit the line moves down and the weight crosses it', () => {
    const { y, limitY } = geometry(rising, -0.4);
    expect(limitY).toBeCloseTo(64, 0);
    expect(y(82.4)).toBeCloseTo(46, 0);
    expect(y(81)).toBeGreaterThan(limitY);
  });

  it('a flat period does not look like a mountain', () => {
    const { y } = geometry(flat(81.9), 0.1);
    expect(y(81.9) - y(82)).toBeCloseTo(4.5);
  });

  it.each([
    [[...flat(60)], 22],
    [[...flat(110)], -28],
  ])('a weight far from the limit stays inside the drawing', (values, margin) => {
    const { y, limitY } = geometry(values, margin);
    for (const point of [y(values[0]), limitY]) {
      expect(point).toBeGreaterThanOrEqual(30);
      expect(point).toBeLessThanOrEqual(130);
    }
  });

  it('gives the vertical axis the kilos of its two edges', () => {
    const { y, domain } = geometry(rising, -0.4);
    expect(y(domain[1])).toBeCloseTo(0);
    expect(y(domain[0])).toBeCloseTo(196);
  });
});

describe('horizonGeometry: the margin text', () => {
  it('goes in the middle of the gap between the limit and the last week', () => {
    const { marginY, limitY, y } = geometry(falling, 1.9);
    expect(marginY).toBeCloseTo((limitY + y(80.1)) / 2 + 5);
  });

  // 36 px at 45 px per kilo is 0.8 kg.
  it('moves to the line of the limit label when the gap is under 36 px', () => {
    expect(geometry(flat(81.1), 0.9).marginY).toBeGreaterThan(30);
    expect(geometry(flat(81.3), 0.7).marginY).toBe(21);
    expect(geometry(flat(81.5), 0.5).marginY).toBe(21);
  });

  it('on the limit it also clears the halo of the last dot', () => {
    const { marginY, limitY } = geometry(flat(82), 0);
    expect(marginY).toBe(limitY - 16);
  });

  it('moves up too when the line passes through its place in the gap', () => {
    const drop = [...Array<number>(11).fill(81.7), 80.1];
    expect(geometry(drop, 1.9).marginY).toBe(21);
  });

  it('above the limit it goes under the limit line', () => {
    const { marginY, limitY } = geometry(rising, -0.4);
    expect(marginY).toBeCloseTo(limitY + 24);
  });

  it('above the limit it goes lower when the line crosses its place', () => {
    const jump = [...Array<number>(11).fill(81.4), 82.4];
    const { marginY, y } = geometry(jump, -0.4);
    expect(marginY).toBeGreaterThan(y(81.4) + 15);
  });

  it('without a complete week it sits next to the limit label', () => {
    expect(geometry(Array<null>(12).fill(null), 1.2).marginY).toBe(21);
  });
});

describe('horizonGeometry: the first value', () => {
  it('is written under the start of the line', () => {
    const { first, y } = geometry(falling, 1.9);
    expect(first).toEqual({ value: 81.6, x: 24, y: y(81.6) + 20 });
  });

  it('goes above the start when the line falls through its place', () => {
    const { first, y } = geometry([81, 80, ...Array<number>(10).fill(80)], 2);
    expect(first?.y).toBe(y(81) - 10);
  });

  it('above the limit it goes above the start, and the limit label under its line', () => {
    const { first, y, limitLabelY, limitY } = geometry([82.4, 82.3, ...Array<number>(10).fill(82.2)], -0.2);
    expect(first?.y).toBe(y(82.4) - 10);
    expect(limitLabelY).toBe(limitY + 18);
  });

  it('is left out with fewer than 3 weeks', () => {
    const { first, few } = geometry([...Array<null>(10).fill(null), 80.4, 80.1], 1.9);
    expect(few).toBe(true);
    expect(first).toBeNull();
  });
});

describe('horizonGeometry: without a limit', () => {
  it('the highest week is the top of the drawing', () => {
    const { y } = geometry(falling, 0, { limitKg: null, marginKg: null });
    expect(y(81.6)).toBe(30);
    expect(y(80.1)).toBeCloseTo(97.5);
  });

  it('without weigh-ins either, every number is still a number', () => {
    const { limitY, domain } = geometry(Array<null>(12).fill(null), 0, { limitKg: null, marginKg: null });
    expect([limitY, ...domain].every(Number.isFinite)).toBe(true);
  });
});
