import type { Report } from '@/api/report';
import { duration, oneDecimal, upToOne, whole } from '@/numbers';

/** The metrics that the table shows: the API also answers these three, which have no row yet. */
export type ReportKey = Exclude<Report['metrics'][number]['key'], 'muscleMass' | 'fatMass' | 'visceralFat'>;

/** How a metric of the report is named and written (design 6.1). */
export interface ReportMetric {
  name: string;
  format: (value: number) => string;
  unit?: string;
  /** Only when it is not the one of the figures: body fat is in %, and its change in points. */
  changeUnit?: string;
}

export const REPORT_METRICS: Record<ReportKey, ReportMetric> = {
  weight: { name: 'Peso', format: oneDecimal.format, unit: 'kg' },
  bodyFat: { name: 'Grasa corporal', format: oneDecimal.format, unit: '%', changeUnit: 'puntos' },
  steps: { name: 'Pasos al día', format: whole.format },
  totalKcal: { name: 'Gasto diario', format: whole.format, unit: 'kcal' },
  sleepMin: { name: 'Sueño', format: duration },
  vo2max: { name: 'VO2max', format: oneDecimal.format },
  restingHr: { name: 'FC en reposo', format: whole.format, unit: 'lpm' },
  hrvSdnn: { name: 'HRV (SDNN)', format: whole.format, unit: 'ms' },
  // Counted per week, as in Entrenos: "3" or "2.4".
  strengthSessions: { name: 'Sesiones de fuerza', format: upToOne.format },
  sets: { name: 'Series', format: upToOne.format },
};

/** The four groups of the report, in order. */
export const REPORT_GROUPS: { name: string; keys: ReportKey[] }[] = [
  { name: 'Cuerpo', keys: ['weight', 'bodyFat'] },
  { name: 'Actividad', keys: ['steps', 'totalKcal', 'sleepMin'] },
  { name: 'Condición física', keys: ['vo2max', 'restingHr', 'hrvSdnn'] },
  { name: 'Entrenos por semana', keys: ['strengthSessions', 'sets'] },
];
