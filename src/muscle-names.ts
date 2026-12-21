/** Hevy's names in Spanish. Its "other" says nothing, so it has none. */
const NAMES = new Map([
  ['quadriceps', 'cuádriceps'],
  ['hamstrings', 'isquios'],
  ['glutes', 'glúteo'],
  ['calves', 'pantorrilla'],
  ['abductors', 'abductores'],
  ['adductors', 'aductores'],
  ['lats', 'dorsales'],
  ['upper_back', 'espalda alta'],
  ['lower_back', 'espalda baja'],
  ['traps', 'trapecio'],
  ['chest', 'pecho'],
  ['shoulders', 'hombro'],
  ['biceps', 'bíceps'],
  ['triceps', 'tríceps'],
  ['forearms', 'antebrazo'],
  ['abdominals', 'abdomen'],
  ['neck', 'cuello'],
  ['cardio', 'cardio'],
  ['full_body', 'cuerpo completo'],
]);

const list = new Intl.ListFormat('es-MX');

/** "Pecho. Secundarios: tríceps y hombro". A muscle without a Spanish name is left out. */
export function describeMuscles(primary: string, secondary: string[]): string {
  const main = NAMES.get(primary);
  const others = secondary.flatMap((muscle) => NAMES.get(muscle) ?? []);
  return [
    main && main.charAt(0).toUpperCase() + main.slice(1),
    others.length > 0 && `${others.length === 1 ? 'Secundario' : 'Secundarios'}: ${list.format(others)}`,
  ]
    .filter(Boolean)
    .join('. ');
}
