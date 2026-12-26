/*
 * The API sends days as 'YYYY-MM-DD', already in Mexico City. They are read and written as UTC
 * so the browser's time zone can never move them to another day.
 */
const DAY_MS = 86_400_000;
const dayMonth = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const shortDayMonth = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const weekdayName = new Intl.DateTimeFormat('es-MX', { weekday: 'long', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat('es-MX', { month: 'long', timeZone: 'UTC' });
const shortMonthName = new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' });

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10);
}

/** How many days `to` is after `from`. */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS;
}

/** The Monday of that day's week. */
export function weekStart(day: string): string {
  return addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
}

/** "12 de enero" */
export function formatDay(day: string): string {
  return dayMonth.format(new Date(day));
}

/** "12 ene", for the charts and their notes. */
export function formatShortDay(day: string): string {
  return shortDayMonth.format(new Date(day)).replace('.', '');
}

/** "enero" for "2026-01", or "enero de 2026" with its year. */
export function formatMonth(month: string, withYear = false): string {
  const name = monthName.format(new Date(month));
  return withYear ? `${name} de ${month.slice(0, 4)}` : name;
}

/** "ene", for the charts. */
export function formatShortMonth(month: string): string {
  return shortMonthName.format(new Date(month)).replace('.', '');
}

/** "8 al 14 de diciembre", "29 de diciembre al 4 de enero" when the month changes, or "8 de diciembre" for one day. */
export function formatRange(from: string, to: string, formatDate = formatDay): string {
  if (from === to) return formatDate(from);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${sameMonth ? Number(from.slice(8)) : formatDate(from)} al ${formatDate(to)}`;
}

/** The dates of the week that starts that Monday. */
export function formatWeek(monday: string): string {
  return formatRange(monday, addDays(monday, 6));
}

/** The calendar day of an instant in Mexico City, and its time there as "4:10". */
export function inMexicoCity(instant: Date): { day: string; time: string } {
  const timeZone = 'America/Mexico_City';
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
  const time = new Intl.DateTimeFormat('es-MX', { timeZone, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).format(instant);
  return { day, time: time.replace(/^0(?=\d)/, '') };
}

const ago = new Intl.RelativeTimeFormat('es-MX');

/** "hace un momento", "hace 20 minutos", "hace 2 horas" or "hace 3 días" */
export function formatAgo(instant: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - instant.getTime()) / 60_000);
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return ago.format(-minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? ago.format(-hours, 'hour') : ago.format(-Math.floor(hours / 24), 'day');
}

const sameYear = (day: string, other: string) => day.slice(0, 4) === other.slice(0, 4);

/** "hoy a la 1:05", "ayer a las 4:10" or "el 12 de enero a las 4:10", with the year in another one. */
export function formatPastMoment(instant: Date, now: Date): string {
  const { day, time } = inMexicoCity(instant);
  const today = inMexicoCity(now).day;
  const date = day === today ? 'hoy' : day === addDays(today, -1) ? 'ayer' : `el ${formatPastDay(day, today)}`;
  return `${date} ${time.startsWith('1:') ? 'a la' : 'a las'} ${time}`;
}

/** "10 de agosto", or "10 de agosto de 2025" in another year. */
export function formatPastDay(day: string, today: string): string {
  return sameYear(day, today) ? formatDay(day) : `${formatDay(day)} de ${day.slice(0, 4)}`;
}

/** "10 ago", or "10 ago 2025" in another year. */
export function formatShortPastDay(day: string, today: string): string {
  return sameYear(day, today) ? formatShortDay(day) : `${formatShortDay(day)} ${day.slice(0, 4)}`;
}

/** "Hoy", "Sábado 3", "Sábado 28 de febrero" in another month, or with its year in another one. */
export function formatSessionDay(day: string, today: string): string {
  if (day === today) return 'Hoy';
  const weekday = weekdayName.format(new Date(day));
  const date = day.slice(0, 7) === today.slice(0, 7) ? Number(day.slice(8)) : formatPastDay(day, today);
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date}`;
}

/**
 * "5 al 11 ene", "6 al 12 oct 2025", or "28 dic 2026 al 3 ene" read in 2027: a week has the year of
 * each side that is not the one of today, so last winter is never read as this one. One day is only its date.
 */
export function formatShortPastRange({ from, to }: { from: string; to: string }, today: string): string {
  const end = formatShortPastDay(to, today);
  if (from === to) return end;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))} al ${end}`;
  const start = sameYear(from, to) ? formatShortDay(from) : `${formatShortDay(from)} ${from.slice(0, 4)}`;
  return `${start} al ${end}`;
}
