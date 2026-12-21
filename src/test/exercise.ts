import type { Exercise } from '@/api/exercise';
import { addDays } from '@/dates';

type Kilos = number | null;

interface Options extends Partial<Omit<Exercise, 'sessions' | 'records'>> {
  /** The 1RM of each session, one every `every` days from 2025-10-20. */
  oneRepMax?: Kilos[];
  heaviest?: Kilos[];
  volume?: Kilos[];
  /** The sessions that the API marks as records. */
  recordsAt?: number[];
  every?: number;
  records?: Partial<Exercise['records']>;
}

/** A made-up answer of GET /exercises/:templateId, asked on 2026-01-15. */
export function makeProgress({
  oneRepMax = [50, 51.5, 51, 53, 52.5, 54.2],
  heaviest = oneRepMax.map((kilos) => kilos && kilos - 12),
  volume = oneRepMax.map((_, i) => 1200 + i * 40),
  recordsAt = [1, 3, 5],
  every = 7,
  records,
  ...exercise
}: Options = {}): Exercise {
  const sessions = oneRepMax.map((oneRepMaxKg, i) => ({
    workoutId: `W-${i}`,
    day: addDays('2025-10-20', i * every),
    oneRepMaxKg,
    heaviestKg: heaviest[i],
    volumeKg: volume[i],
    isRecord: recordsAt.includes(i),
  }));
  const range = { from: '2025-10-18', to: '2026-01-15' };
  return {
    templateId: 'T-1',
    title: 'Demo Press',
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    range,
    period: { key: '90d', range, firstDay: sessions[0]?.day ?? null },
    lastDay: '2025-11-24',
    records: {
      heaviest: { weightKg: 42.5, day: '2025-11-10' },
      oneRepMax: { kg: 54.2, day: '2025-11-24' },
      bestSet: { weightKg: 40, reps: 9, day: '2026-01-05' },
      ...records,
    },
    sessions,
    // Fewer than 40 sessions: one point per session.
    points: sessions.map(({ day, oneRepMaxKg, heaviestKg, volumeKg, isRecord }) => ({
      from: day, to: day, unit: 'session' as const, oneRepMaxKg, heaviestKg, volumeKg, isRecord,
    })),
    ...exercise,
  };
}
