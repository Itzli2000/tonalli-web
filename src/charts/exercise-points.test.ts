import type { Exercise } from '@/api/exercise';
import { pointDates, pointLabel, slotsOf } from './exercise-points';

type Point = Exercise['points'][number];
const point = (unit: Point['unit'], from: string, to = from, oneRepMaxKg: number | null = 50): Point => ({
  unit, from, to, oneRepMaxKg, heaviestKg: 40, volumeKg: 1000, isRecord: false,
});

describe('slotsOf', () => {
  it('keeps the sessions as they come, without gaps', () => {
    const points = [point('session', '2026-01-05'), point('session', '2026-03-05')];
    expect(slotsOf(points)).toEqual(points);
  });

  it('puts an empty slot in each month without sessions, so the line breaks there', () => {
    const slots = slotsOf([point('month', '2025-06-10', '2025-06-30'), point('month', '2025-09-01', '2025-09-30')]);
    expect(slots.map(({ from, oneRepMaxKg }) => [from.slice(0, 7), oneRepMaxKg])).toEqual([
      ['2025-06', 50], ['2025-07', null], ['2025-08', null], ['2025-09', 50],
    ]);
  });

  it('puts an empty slot in each week without sessions', () => {
    const slots = slotsOf([point('week', '2026-01-07', '2026-01-11'), point('week', '2026-01-26', '2026-02-01')]);
    expect(slots.map(({ from, volumeKg }) => [from, volumeKg])).toEqual([
      ['2026-01-07', 1000], ['2026-01-12', null], ['2026-01-19', null], ['2026-01-26', 1000],
    ]);
  });
});

describe('pointLabel', () => {
  it('a session is its day, a week its dates and a month its name, with the year when it is another one', () => {
    expect(pointLabel(point('session', '2026-01-05'), '2026-12-21')).toBe('5 de enero');
    expect(pointLabel(point('session', '2025-11-05'), '2026-12-21')).toBe('5 de noviembre de 2025');
    expect(pointLabel(point('week', '2026-01-05', '2026-01-11'), '2026-12-21')).toBe('5 al 11 ene');
    expect(pointLabel(point('month', '2026-03-01', '2026-03-31'), '2026-12-21')).toBe('marzo');
    expect(pointLabel(point('month', '2025-03-01', '2025-03-31'), '2026-12-21')).toBe('marzo de 2025');
  });
});

describe('pointDates', () => {
  const x = (i: number) => 40 + i * 12;
  it('months of two years say the year at both ends and at January, as B3', () => {
    const months = ['2025-03', '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12',
      '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
    const points = months.map((month) => point('month', `${month}-01`, `${month}-28`));
    const texts = pointDates(points, x, 30, 320, '2026-12-21').map(({ text }) => text);
    expect(texts[0]).toBe('mar 2025');
    expect(texts).toContain('ene 2026');
    expect(texts[texts.length - 1]).toBe('dic 2026');
  });

  it('sessions of another year say the year at their ends', () => {
    const points = [point('session', '2025-10-06'), point('session', '2025-10-20')];
    expect(pointDates(points, x, 30, 320, '2026-12-21').map(({ text }) => text)).toEqual(['6 oct 2025', '20 oct 2025']);
  });

  it('sessions of this year are as before', () => {
    const points = [point('session', '2026-10-06'), point('session', '2026-10-20')];
    expect(pointDates(points, x, 30, 320, '2026-12-21').map(({ text }) => text)).toEqual(['6 oct', '20 oct']);
  });
});
