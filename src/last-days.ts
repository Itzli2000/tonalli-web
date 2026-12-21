import type { Activity } from './api/activity';

type Day = Activity['last14'][number];

/** Whether the day has at least one value; 0 is a value. */
export const hasDayData = ({ activeKcal, basalKcal, totalKcal, steps, exerciseMin, sleepMin }: Day) =>
  (activeKcal ?? basalKcal ?? totalKcal ?? steps ?? exerciseMin ?? sleepMin) !== null;

/** Whether the day has nothing from the watch. Sleep has its own days without data, so it does not count. */
export const isWithoutWatch = (day: Day) => !hasDayData({ ...day, sleepMin: null });
