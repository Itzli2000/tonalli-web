import { formatAgo, formatPastDay, formatRange, formatSessionDay, formatShortPastDay, formatShortPastRange } from './dates';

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

describe('formatPastDay', () => {
  it('has the year only when it is another one', () => {
    expect(formatPastDay('2026-01-05', '2026-01-15')).toBe('5 de enero');
    expect(formatPastDay('2025-08-10', '2026-01-15')).toBe('10 de agosto de 2025');
    expect(formatShortPastDay('2026-01-05', '2026-01-15')).toBe('5 ene');
    expect(formatShortPastDay('2025-08-10', '2026-01-15')).toBe('10 ago 2025');
  });
});

describe('formatAgo', () => {
  const now = new Date('2026-01-15T18:00:00Z');
  it.each([
    ['2026-01-15T17:59:20Z', 'hace un momento'],
    ['2026-01-15T17:59:00Z', 'hace 1 minuto'],
    ['2026-01-15T17:00:01Z', 'hace 59 minutos'],
    ['2026-01-15T17:00:00Z', 'hace 1 hora'],
    ['2026-01-14T18:00:01Z', 'hace 23 horas'],
    ['2026-01-14T18:00:00Z', 'hace 1 día'],
    ['2026-01-05T18:00:00Z', 'hace 10 días'],
    // The clock of the phone can be behind the one of the API.
    ['2026-01-15T18:05:00Z', 'hace un momento'],
  ])('%s is "%s"', (instant, text) => {
    expect(formatAgo(new Date(instant), now)).toBe(text);
  });
});

describe('formatRange', () => {
  it.each([
    ['2026-12-20', '2026-12-26', '20 al 26 de diciembre'],
    ['2026-11-27', '2026-12-26', '27 de noviembre al 26 de diciembre'],
    ['2026-12-26', '2026-12-26', '26 de diciembre'],
  ])('%s to %s is "%s"', (from, to, text) => {
    expect(formatRange(from, to)).toBe(text);
  });
});

describe('formatShortPastRange', () => {
  it.each([
    ['2026-01-11', '2026-01-11', '2026-01-15', '11 ene'],
    ['2025-10-06', '2025-10-06', '2026-01-15', '6 oct 2025'],
    ['2026-01-05', '2026-01-11', '2026-01-15', '5 al 11 ene'],
    ['2025-10-06', '2025-10-12', '2026-01-15', '6 al 12 oct 2025'],
    ['2025-09-29', '2025-10-05', '2026-01-15', '29 sep al 5 oct 2025'],
    // A week that crosses New Year has the year of each side that is not this one.
    ['2025-12-29', '2026-01-04', '2026-01-15', '29 dic 2025 al 4 ene'],
    ['2026-12-28', '2027-01-03', '2027-01-10', '28 dic 2026 al 3 ene'],
    ['2025-12-29', '2026-01-04', '2027-01-10', '29 dic 2025 al 4 ene 2026'],
    // Last year's week is not this winter's, even if it is the latest one.
    ['2026-12-21', '2026-12-27', '2027-01-10', '21 al 27 dic 2026'],
  ])('%s to %s, read on %s, is "%s"', (from, to, today, text) => {
    expect(formatShortPastRange({ from, to }, today)).toBe(text);
  });
});
