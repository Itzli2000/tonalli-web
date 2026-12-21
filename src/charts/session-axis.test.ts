import { CHARACTER } from './weekly-line-geometry';
import { lastWith, sessionDates } from './session-axis';

/** Sessions every `step` px from 60 to the right. */
const dates = (days: string[], step: number) => sessionDates(days, (i) => 60 + i * step, 50, 60 + (days.length - 1) * step);

describe('sessionDates', () => {
  it('has the first and the last day, and the months that start between them', () => {
    const days = ['2025-10-20', '2025-10-27', '2025-11-03', '2025-11-10', '2025-12-01', '2025-12-08', '2025-12-15'];
    expect(dates(days, 50).map(({ text }) => text)).toEqual(['20 oct', 'nov', 'dic', '15 dic']);
  });

  it('one session has its day under it', () => {
    expect(sessionDates(['2025-10-20'], () => 200, 50, 326)).toEqual([{ text: '20 oct', x: 200 }]);
  });

  it('leaves out a month that would touch another date', () => {
    const days = ['2025-10-31', '2025-11-03', '2025-11-10', '2025-11-17', '2025-12-01', '2025-12-02'];
    expect(dates(days, 40).map(({ text }) => text)).toEqual(['31 oct', '2 dic']);
  });

  it('with 40 sessions no text touches another nor leaves the plot', () => {
    const days = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2025, 9, 20 + i * 2)).toISOString().slice(0, 10));
    const texts = dates(days, 6.5);
    expect(texts.length).toBeGreaterThan(2);
    const sides = texts.map(({ text, x }) => [x - (text.length * CHARACTER) / 2, x + (text.length * CHARACTER) / 2]);
    sides.slice(1).forEach(([left], i) => expect(left).toBeGreaterThan(sides[i][1]));
    expect(sides[0][0]).toBeGreaterThanOrEqual(50);
    expect(sides.at(-1)![1]).toBeLessThanOrEqual(60 + 39 * 6.5);
  });
});

describe('lastWith', () => {
  it('is the newest session that has the figure', () => {
    expect(lastWith([5, 0, null])).toBe(1);
    expect(lastWith([null])).toBe(-1);
  });
});
