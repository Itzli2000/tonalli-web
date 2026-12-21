import { makeStage } from '@/test/stages';
import { KIND_NAMES, stageDates } from './stage-names';

const TODAY = '2026-12-21';

describe('KIND_NAMES', () => {
  it('names the four kinds', () => {
    expect(KIND_NAMES).toEqual({ deficit: 'Déficit', transition: 'Transición', maintenance: 'Mantenimiento', other: 'Otra' });
  });
});

describe('stageDates', () => {
  it.each([
    ['an open stage', '2026-11-02', null, 'Desde el 2 de noviembre'],
    ['a stage with an end', '2026-05-11', '2026-10-25', '11 de mayo al 25 de octubre'],
    ['a stage inside one month', '2026-07-06', '2026-07-20', '6 al 20 de julio'],
    ['an open stage of another year', '2025-11-02', null, 'Desde el 2 de noviembre de 2025'],
    ['a stage of another year', '2025-05-11', '2025-10-25', '11 de mayo al 25 de octubre de 2025'],
    ['a stage that crosses the year', '2025-12-01', '2026-01-15', '1 de diciembre de 2025 al 15 de enero'],
    ['a stage that ends next year', '2026-12-01', '2027-01-15', '1 de diciembre al 15 de enero de 2027'],
  ])('%s', (_, startsOn, endsOn, text) => {
    expect(stageDates(makeStage({ startsOn, endsOn }), TODAY)).toBe(text);
  });
});
