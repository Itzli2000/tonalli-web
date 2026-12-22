import type { Body } from '@/api/body';

/** Whether a metric has its chart: a week of the period with data. */
export const isDrawn = ({ series }: Pick<Body['weight'], 'series'>) => series !== null && series.points.some(({ value }) => value !== null);
