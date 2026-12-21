import { formatSessionDay } from './dates';

describe('formatSessionDay', () => {
  it.each([
    ['2026-01-15', 'Hoy'],
    ['2026-01-14', 'Miércoles 14'],
    ['2026-01-01', 'Jueves 1'],
    ['2025-12-31', 'Miércoles 31 de diciembre de 2025'],
    ['2025-01-15', 'Miércoles 15 de enero de 2025'],
  ])('on 2026-01-15 writes %s as %s', (day, text) => {
    expect(formatSessionDay(day, '2026-01-15')).toBe(text);
  });

  it('says the month, without the year, when it is another one of this year', () => {
    expect(formatSessionDay('2026-02-28', '2026-03-02')).toBe('Sábado 28 de febrero');
  });
});
