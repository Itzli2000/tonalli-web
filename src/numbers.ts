const format = (min: number, max: number) =>
  new Intl.NumberFormat('es-MX', { minimumFractionDigits: min, maximumFractionDigits: max });

/** "10,000" */
export const whole = format(0, 0);
/** "80.0": figures that are compared with each other keep their decimal. */
export const oneDecimal = format(1, 1);
/** "82" or "82.25": what the user typed in Ajustes. */
export const upToTwo = format(0, 2);
