import { ApiCallError } from '@/api/http';
import type { RenphoUpload } from '@/api/renpho';
import { uploadError, uploadSummary } from './upload-summary';

// Made-up counts and dates.
const result: RenphoUpload = {
  rowsRead: 640, rowsSkipped: 0, stored: 600, duplicate: 38, from: '2025-03-10', to: '2026-01-15', duplicateFile: false,
};

describe('uploadSummary', () => {
  it('counts the new weigh-ins and the ones that were there, with both years', () => {
    expect(uploadSummary(result)).toBe('600 pesajes nuevos, 38 ya estaban. Del 10 mar 2025 al 15 ene 2026.');
  });

  it('speaks in singular', () => {
    expect(uploadSummary({ ...result, stored: 1, duplicate: 1, rowsSkipped: 1 })).toBe(
      '1 pesaje nuevo, 1 ya estaba. Del 10 mar 2025 al 15 ene 2026. 1 fila no se pudo leer.',
    );
  });

  it('adds the rows that could not be read', () => {
    expect(uploadSummary({ ...result, stored: 0, rowsSkipped: 2 })).toBe(
      '0 pesajes nuevos, 38 ya estaban. Del 10 mar 2025 al 15 ene 2026. 2 filas no se pudieron leer.',
    );
  });

  it('says that the same file was there already, and nothing else', () => {
    expect(uploadSummary({ ...result, stored: 0, duplicate: 0, from: null, to: null, duplicateFile: true })).toBe(
      'Ese archivo ya estaba subido. No se guardó nada nuevo.',
    );
  });
});

describe('uploadError', () => {
  const invalid = (details?: string[]) => new ApiCallError('INVALID_PAYLOAD', undefined, details);

  it.each([
    [new ApiCallError('PAYLOAD_TOO_LARGE'), 'El archivo pesa más de 2 MB.'],
    [invalid(['Hora', 'Masa ósea(kg)']), 'No es el CSV de tu báscula: le faltan las columnas Hora y Masa ósea(kg). No se guardó nada.'],
    [invalid(['Fecha', 'Hora', 'Edad metabólica']), 'No es el CSV de tu báscula: le faltan las columnas Fecha, Hora y Edad metabólica. No se guardó nada.'],
    [invalid(['Hora']), 'No es el CSV de tu báscula: le falta la columna Hora. No se guardó nada.'],
    [invalid(), 'No reconocemos el archivo. Exporta el CSV de la báscula en español.'],
    [invalid([]), 'No reconocemos el archivo. Exporta el CSV de la báscula en español.'],
    [new ApiCallError('INTERNAL'), 'No se pudo subir. Intenta de nuevo.'],
    [new TypeError('Failed to fetch'), 'No se pudo subir. Intenta de nuevo.'],
  ])('puts %o in words', (error, text) => {
    expect(uploadError(error)).toBe(text);
  });
});
