import { inMexicoCity, weekStart } from '@/dates';

const KEY = 'tonalli:weight-alert-closed';
const week = (now: Date) => weekStart(inMexicoCity(now).day);

/** Whether the weight alert was closed in the week of `now`, in Mexico City (D8). */
export function isAlertClosed(now: Date, storage?: Storage): boolean {
  try {
    // Inside the try: in some private modes even reaching for localStorage throws.
    return (storage ?? localStorage).getItem(KEY) === week(now);
  } catch {
    return false;
  }
}

/** Remembers in this browser that the alert was closed, until the week of `now` ends. */
export function closeAlert(now: Date, storage?: Storage): void {
  try {
    (storage ?? localStorage).setItem(KEY, week(now));
  } catch {
    // Nothing to remember it with: it comes back on the next load.
  }
}
