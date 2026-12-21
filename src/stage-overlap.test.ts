import type { OverlappedStage } from '@/api/http';
import { overlapMessage } from './stage-overlap';

const TODAY = '2026-12-21';
const other = (startsOn: string, endsOn: string | null): OverlappedStage => ({ id: 'a', name: 'Etapa A', startsOn, endsOn });

describe('overlapMessage', () => {
  it('an open stage that started before: it can be ended the day before', () => {
    expect(overlapMessage(other('2026-02-02', null), '2026-03-10', TODAY)).toEqual({
      field: 'startsOn',
      text: 'Etapa A sigue abierta desde el 2 de febrero.',
      canClose: true,
      closeText: 'Terminarla el 9 de marzo',
    });
  });

  it('a stage with an end, and the new one starts inside it', () => {
    expect(overlapMessage(other('2026-02-02', '2026-04-26'), '2026-03-10', TODAY)).toEqual({
      field: 'startsOn',
      text: 'Se encima con Etapa A, que termina el 26 de abril. Empieza el 27 o después.',
      canClose: false,
    });
  });

  it('a stage that starts after the new one', () => {
    expect(overlapMessage(other('2026-02-02', '2026-04-26'), '2026-01-10', TODAY)).toEqual({
      field: 'endsOn',
      text: 'Se encima con Etapa A, que empieza el 2 de febrero. Termina el 1 o antes.',
      canClose: false,
    });
  });

  it('an open stage that starts the same day', () => {
    expect(overlapMessage(other('2026-02-02', null), '2026-02-02', TODAY)).toEqual({
      field: 'startsOn',
      text: 'Etapa A empieza ese mismo día. Elige otro inicio.',
      canClose: false,
    });
  });

  it('a stage with an end that starts the same day is one the new one starts inside', () => {
    expect(overlapMessage(other('2026-02-02', '2026-02-20'), '2026-02-02', TODAY).text).toBe(
      'Se encima con Etapa A, que termina el 20 de febrero. Empieza el 21 o después.',
    );
  });

  describe('a day in another month', () => {
    it('after the end', () => {
      expect(overlapMessage(other('2026-02-02', '2026-04-30'), '2026-03-10', TODAY).text).toBe(
        'Se encima con Etapa A, que termina el 30 de abril. Empieza el 1 de mayo o después.',
      );
    });

    it('before the start', () => {
      expect(overlapMessage(other('2026-02-01', null), '2026-01-10', TODAY).text).toBe(
        'Se encima con Etapa A, que empieza el 1 de febrero. Termina el 31 de enero o antes.',
      );
    });

    it('in the button', () => {
      expect(overlapMessage(other('2026-02-02', null), '2026-03-01', TODAY).closeText).toBe('Terminarla el 28 de febrero');
    });
  });

  describe('a day in another year', () => {
    it('after the end', () => {
      expect(overlapMessage(other('2025-02-02', '2025-12-31'), '2025-03-10', TODAY).text).toBe(
        'Se encima con Etapa A, que termina el 31 de diciembre de 2025. Empieza el 1 de enero o después.',
      );
    });

    it('before the start', () => {
      expect(overlapMessage(other('2027-01-01', null), '2026-12-10', TODAY).text).toBe(
        'Se encima con Etapa A, que empieza el 1 de enero de 2027. Termina el 31 de diciembre o antes.',
      );
    });

    it('in an open stage and its button', () => {
      expect(overlapMessage(other('2025-11-02', null), '2026-01-01', TODAY)).toMatchObject({
        text: 'Etapa A sigue abierta desde el 2 de noviembre de 2025.',
        closeText: 'Terminarla el 31 de diciembre de 2025',
      });
    });
  });
});
