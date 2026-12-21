const format = (min: number, max: number) =>
  new Intl.NumberFormat('es-MX', { minimumFractionDigits: min, maximumFractionDigits: max });

/** "10,000" */
export const whole = format(0, 0);
/** "80.0": figures that are compared with each other keep their decimal. */
export const oneDecimal = format(1, 1);
/** "12" or "7.5": averages that are read one by one. */
export const upToOne = format(0, 1);
/** "82" or "82.25": what the user typed in Ajustes. */
export const upToTwo = format(0, 2);

/** Minutes in words: 408 is "6 h 48 min"; 420 is "7 h"; 13 is "13 min". */
export function duration(minutes: number): string {
  if (minutes > 0 && minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}
