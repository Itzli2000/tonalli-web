import { daysOf, describeDays, runsOf } from './gap-days';

const gap = (from: string, to = from) => ({ from, to });

describe('gap days', () => {
  it('goes from gaps to days and back', () => {
    const days = daysOf([gap('2025-10-30', '2025-11-01'), gap('2025-12-09')]);
    expect(days).toEqual(['2025-10-30', '2025-10-31', '2025-11-01', '2025-12-09']);
    expect(runsOf(days)).toEqual([gap('2025-10-30', '2025-11-01'), gap('2025-12-09')]);
  });

  it.each([
    [[gap('2025-12-09')], '9 dic'],
    [[gap('2025-10-14', '2025-10-22'), gap('2025-12-09')], '14 al 22 oct y 9 dic'],
    [[gap('2025-10-28', '2025-11-03')], '28 oct al 3 nov'],
    [[gap('2025-11-21', '2025-11-22'), gap('2025-12-14')], '21 y 22 nov, 14 dic'],
    [[gap('2025-10-31', '2025-11-01')], '31 oct y 1 nov'],
    [[gap('2025-10-01'), gap('2025-10-03'), gap('2025-10-05')], '1 oct, 3 oct y 5 oct'],
  ])('names a few gaps by date', (gaps, text) => {
    expect(describeDays(daysOf(gaps))).toBe(text);
  });

  it('sums up many gaps', () => {
    const gaps = [gap('2025-10-01'), gap('2025-10-03', '2025-10-09'), gap('2025-11-05', '2025-11-06'), gap('2025-12-09')];
    expect(describeDays(daysOf(gaps))).toBe('11 días en 4 periodos, el más largo del 3 al 9 oct');
    expect(describeDays(daysOf(gaps), { unit: 'noches', more: true })).toBe('11 noches más en 4 periodos, el más largo del 3 al 9 oct');
  });

  it('sums up many single days', () => {
    expect(describeDays(['2025-10-01', '2025-10-03', '2025-10-05', '2025-10-07'])).toBe('4 días sueltos');
  });
});
