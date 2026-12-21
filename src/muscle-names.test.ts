import { describeMuscles } from './muscle-names';

describe('describeMuscles', () => {
  it.each([
    ['chest', ['triceps', 'shoulders'], 'Pecho. Secundarios: tríceps y hombro'],
    ['quadriceps', ['glutes', 'hamstrings'], 'Cuádriceps. Secundarios: glúteo e isquios'],
    ['upper_back', ['biceps'], 'Espalda alta. Secundario: bíceps'],
    ['calves', [], 'Pantorrilla'],
  ])('%s with %o is "%s"', (primary, secondary, text) => {
    expect(describeMuscles(primary, secondary)).toBe(text);
  });

  it('leaves out a muscle without a Spanish name', () => {
    expect(describeMuscles('chest', ['new_muscle', 'triceps'])).toBe('Pecho. Secundario: tríceps');
    expect(describeMuscles('new_muscle', ['triceps'])).toBe('Secundario: tríceps');
    expect(describeMuscles('other', ['toString'])).toBe('');
  });
});
