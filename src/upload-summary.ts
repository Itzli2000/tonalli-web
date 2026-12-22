import { ApiCallError } from '@/api/http';
import type { RenphoUpload } from '@/api/renpho';
import { formatShortDay } from '@/dates';
import { whole } from '@/numbers';

const count = (value: number, one: string, many: string) => `${whole.format(value)} ${value === 1 ? one : many}`;
const columns = new Intl.ListFormat('es-MX');

/** What a good upload did, in words. */
export function uploadSummary({ duplicateFile, stored, duplicate, from, to, rowsSkipped }: RenphoUpload): string {
  if (duplicateFile) return 'Ese archivo ya estaba subido. No se guardó nada nuevo.';
  const parts = [
    `${count(stored, 'pesaje nuevo', 'pesajes nuevos')}, ${count(duplicate, 'ya estaba', 'ya estaban')}.`,
  ];
  // Both years, as the file can hold more than one. Only a duplicate file has no dates.
  const date = (day: string) => `${formatShortDay(day)} ${day.slice(0, 4)}`;
  if (from && to) parts.push(`Del ${date(from)} al ${date(to)}.`);
  if (rowsSkipped) parts.push(count(rowsSkipped, 'fila no se pudo leer.', 'filas no se pudieron leer.'));
  return parts.join(' ');
}

/** Why an upload failed, in words. */
export function uploadError(error: unknown): string {
  const { code, details } = error instanceof ApiCallError ? error : new ApiCallError();
  if (code === 'PAYLOAD_TOO_LARGE') return 'El archivo pesa más de 2 MB.';
  if (code !== 'INVALID_PAYLOAD') return 'No se pudo subir. Intenta de nuevo.';
  // Without the missing columns, the file is not text or has no weigh-in that can be read.
  if (!details?.length) return 'No reconocemos el archivo. Exporta el CSV de la báscula en español.';
  const missing = details.length === 1 ? 'le falta la columna' : 'le faltan las columnas';
  return `No es el CSV de tu báscula: ${missing} ${columns.format(details)}. No se guardó nada.`;
}
