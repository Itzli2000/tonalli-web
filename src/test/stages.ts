import type { Stage } from '@/api/stages';

/** Made-up stages, newest first, as the API sends them. */
export const STAGES: Stage[] = [
  { id: 's3', name: 'Mantenimiento', kind: 'maintenance', startsOn: '2026-11-02', endsOn: null, note: null },
  { id: 's2', name: 'Déficit', kind: 'deficit', startsOn: '2026-05-11', endsOn: '2026-10-25', note: 'Una nota de prueba.' },
  { id: 's1', name: 'Transición', kind: 'transition', startsOn: '2026-02-02', endsOn: '2026-05-03', note: null },
];

export const makeStage = (fields: Partial<Stage> = {}): Stage => ({
  id: 'new',
  name: 'Etapa A',
  kind: 'other',
  startsOn: '2026-12-01',
  endsOn: null,
  note: null,
  ...fields,
});

/**
 * Radix Select uses pointer capture and scrolls the chosen option into view. jsdom has neither,
 * so the tests that open a Select give them empty versions.
 */
export function allowSelect() {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
}
