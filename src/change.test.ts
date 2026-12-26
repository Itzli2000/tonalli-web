import { comparedDates, formatChange } from './change';
import { duration, oneDecimal, upToOne, whole } from './numbers';

describe('formatChange', () => {
  it.each([
    ['up', 0.5, upToOne.format, undefined, '+0.5'],
    ['down, with its unit', -1.4, oneDecimal.format, 'kg', '−1.4 kg'],
    ['one point is also "puntos"', -1, oneDecimal.format, 'puntos', '−1.0 puntos'],
    ['thousands', 1200, whole.format, 'kcal', '+1,200 kcal'],
    ['more than an hour of sleep', -72, duration, undefined, '−1 h 12 min'],
    ['an exact hour of sleep', 60, duration, undefined, '+1 h'],
    ['less than an hour of sleep', 13, duration, undefined, '+13 min'],
  ])('%s', (_, change, format, unit, text) => {
    expect(formatChange(change, format, unit)).toBe(text);
  });

  it('uses the real minus sign, and not a hyphen', () => {
    expect(formatChange(-2, whole.format).codePointAt(0)).toBe(0x2212);
  });

  it.each([
    ['kg', oneDecimal.format],
    [undefined, duration],
  ])('without a change is only "Igual" (%s)', (unit, format) => {
    expect(formatChange(0, format, unit)).toBe('Igual');
  });
});

describe('comparedDates', () => {
  const before = { from: '2025-03-03', to: '2025-03-09' };
  const now = { from: '2025-06-02', to: '2025-06-08' };

  it('gives both ranges with the last day that counts', () => {
    expect(comparedDates({ beforeRange: before, nowRange: now }, '2025-06-10')).toEqual({ before, now, asOf: '2025-06-10' });
  });

  it.each([
    ['without a comparison', null],
    ['without the range before', { beforeRange: null, nowRange: now }],
    ['without the range now', { beforeRange: before, nowRange: null }],
  ])('has none %s', (_, comparison) => {
    expect(comparedDates(comparison, '2025-06-10')).toBeNull();
  });
});
