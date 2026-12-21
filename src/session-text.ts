import type { Workout, WorkoutRow } from '@/api/workouts';
import { formatSessionDay, inMexicoCity } from '@/dates';
import { upToOne, whole } from '@/numbers';

/** "4 series" */
export const setsText = (sets: number) => `${sets} ${sets === 1 ? 'serie' : 'series'}`;

/** "Lunes 12, 47 min, 14 series". A workout of the watch has no sets, so it says its calories. */
export function describeSession({ day, durationMin, sets, activeKcal }: Pick<WorkoutRow, 'day' | 'durationMin' | 'sets'> & Partial<WorkoutRow>): string {
  const amount = sets !== null ? setsText(sets) : activeKcal != null && `${whole.format(activeKcal)} kcal`;
  return [formatSessionDay(day, inMexicoCity(new Date()).day), `${durationMin} min`, amount].filter(Boolean).join(', ');
}

/** "60 s", "12 min 34 s" */
function secondsText(seconds: number): string {
  if (seconds <= 60) return `${seconds} s`;
  const rest = seconds % 60;
  return `${Math.floor(seconds / 60)} min${rest ? ` ${rest} s` : ''}`;
}

/** "42.5 kg × 9", or what the set has when it has no weight and repetitions. One decimal, as Ejercicio. */
export function bestSetText({ weightKg, reps, durationS, distanceM }: NonNullable<Workout['exercises'][number]['best']>): string | null {
  // 0 is a field left empty in Hevy.
  if (weightKg && reps) return `${upToOne.format(weightKg)} kg × ${reps}`;
  const parts = [
    weightKg && `${upToOne.format(weightKg)} kg`,
    reps && `${reps} ${reps === 1 ? 'repetición' : 'repeticiones'}`,
    distanceM && (distanceM < 1000 ? `${whole.format(distanceM)} m` : `${upToOne.format(distanceM / 1000)} km`),
    durationS && secondsText(durationS),
  ];
  return parts.filter(Boolean).join(', ') || null;
}
