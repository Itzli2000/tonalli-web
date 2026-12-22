import type { Body } from '@/api/body';
import { oneDecimal, whole } from '@/numbers';

export type ScaleMetricKey = NonNullable<Body['scaleLatest']>['metrics'][number]['key'];

/** How a metric of the scale is named and written (design 6.2). */
export interface ScaleMetric {
  name: string;
  format: (value: number) => string;
  unit?: string;
  /** The unit of a change: water and protein are in %, and their change in points. */
  changeUnit: (change: number) => string | undefined;
}

const metric = (name: string, format: ScaleMetric['format'], unit?: string, changeUnit: ScaleMetric['changeUnit'] = () => unit): ScaleMetric => ({
  name,
  format,
  unit,
  changeUnit,
});

const points = () => 'puntos';

export const SCALE_METRICS: Record<ScaleMetricKey, ScaleMetric> = {
  visceral_fat: metric('Grasa visceral', whole.format),
  body_water_pct: metric('Agua corporal', oneDecimal.format, '%', points),
  muscle_mass_kg: metric('Masa muscular', oneDecimal.format, 'kg'),
  bone_mass_kg: metric('Masa ósea', oneDecimal.format, 'kg'),
  protein_pct: metric('Proteína', oneDecimal.format, '%', points),
  bmr_kcal: metric('Metabolismo basal', whole.format, 'kcal'),
  metabolic_age: metric('Edad metabólica', whole.format, 'años', (change) => (Math.abs(change) === 1 ? 'año' : 'años')),
};
