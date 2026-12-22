import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DataSummary } from '@/api/data-summary';
import { makeDataSummary } from '@/test/data-summary';
import { DataSummaryList } from './DataSummaryList';

const STORED = makeDataSummary({
  sources: [
    { source: 'health', count: 498, firstDay: '2025-08-04', lastDay: '2026-12-22' },
    { source: 'hevy', count: 146, firstDay: '2025-08-11', lastDay: '2026-12-20' },
    { source: 'renpho', count: 212, firstDay: '2025-09-01', lastDay: '2026-12-21' },
  ],
});
const show = (data: DataSummary) => render(<DataSummaryList state={{ kind: 'ready', data, key: 'data', waiting: false }} onRetry={vi.fn()} />);
/** The text of each line and of the figure: the boxes with no box inside. */
const rows = () =>
  screen.getAllByRole('listitem').map((row) =>
    [...row.querySelectorAll('div')].filter((box) => !box.querySelector('div')).map((line) => line.textContent),
  );
/** The classes of each box of each row, without the bars of the skeleton: what gives a row its height. */
const boxes = () =>
  screen.getAllByRole('listitem', { hidden: true }).map((row) =>
    [row, ...row.querySelectorAll('div:not([data-slot=skeleton])')].map((box) => box.className),
  );

describe('DataSummaryList', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-22T18:00:00Z') }));
  afterEach(() => void vi.useRealTimers());

  it('shows the three sources: what each one stores, its first and last day, and how much', () => {
    show(STORED);
    expect(rows()).toEqual([
      ['Salud', 'Actividad, sueño, corazón y peso', '4 ago 2025 al 22 dic', '498 días'],
      ['Hevy', 'Entrenos con sus series', '11 ago 2025 al 20 dic', '146 entrenos'],
      ['Báscula', 'Composición corporal', '1 sep 2025 al 21 dic', '212 pesajes'],
    ]);
  });

  it('with only one, says it in singular and with a single date', () => {
    const [health, hevy, renpho] = STORED.sources.map((source) => ({ ...source, count: 1, firstDay: '2026-12-20', lastDay: '2026-12-20' }));
    show({ firstDay: '2026-12-20', sources: [health, hevy, renpho] });
    expect(rows().map((row) => row.slice(2))).toEqual([
      ['20 dic', '1 día'],
      ['20 dic', '1 entreno'],
      ['20 dic', '1 pesaje'],
    ]);
  });

  it('writes the thousands with a comma', () => {
    show({ ...STORED, sources: [{ ...STORED.sources[0], count: 1234 }] });
    expect(rows()[0]).toContain('1,234 días');
  });

  it('a source without data says "Aún no hay datos" in place of its dates and count', () => {
    show({ ...STORED, sources: [...STORED.sources.slice(0, 2), { source: 'renpho', count: 0, firstDay: null, lastDay: null }] });
    expect(rows()[0]).toContain('498 días');
    expect(rows()[2]).toEqual(['Báscula', 'Composición corporal', 'Aún no hay datos']);
  });

  it('while it loads, says so and has a row for each source', () => {
    render(<DataSummaryList state={{ kind: 'loading' }} onRetry={vi.fn()} />);
    const loading = within(screen.getByRole('status', { name: 'Cargando tus datos' }));
    expect(loading.getAllByRole('listitem', { hidden: true })).toHaveLength(3);
  });

  it('while it loads, has the boxes of the real rows, with bars that wrap as their text and are not text', () => {
    const { unmount } = show(STORED);
    const real = boxes();
    unmount();
    render(<DataSummaryList state={{ kind: 'loading' }} onRetry={vi.fn()} />);
    expect(boxes()).toEqual(real);
    const [salud] = screen.getAllByRole('listitem', { hidden: true });
    expect(salud.querySelector('[data-text="Actividad, sueño, corazón y peso"]')).toBeInTheDocument();
    expect(salud.textContent?.trim()).toBe('');
  });

  it('if it fails, says it and "Reintentar" asks again', async () => {
    const onRetry = vi.fn();
    render(<DataSummaryList state={{ kind: 'error', error: new Error('offline') }} onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar tus datos');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
