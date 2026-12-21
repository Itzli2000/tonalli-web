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

/** "8 al 14 de diciembre", or "29 de diciembre al 4 de enero" when the month changes. */
export function formatRange(from: string, to: string, formatDate = formatDay): string {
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

/** "Hoy", "Sábado 3", "Sábado 28 de febrero" in another month, or with its year in another one. */
export function formatSessionDay(day: string, today: string): string {
  if (day === today) return 'Hoy';
  const weekday = weekdayName.format(new Date(day));
  const date = day.slice(0, 7) === today.slice(0, 7) ? Number(day.slice(8)) : formatDay(day);
  const year = day.slice(0, 4) === today.slice(0, 4) ? '' : ` de ${day.slice(0, 4)}`;
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date}${year}`;
}
