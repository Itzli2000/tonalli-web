import { render, screen, within } from '@testing-library/react';
import { upToOne } from '@/numbers';
import { ComparisonTable } from './ComparisonTable';

type Props = Parameters<typeof ComparisonTable>[0];

const sets: Props = {
  caption: 'Series por semana, antes y ahora',
  status: 'ok',
  kind: 'average',
  asOf: '2026-01-12',
  beforeRange: { from: '2025-10-06', to: '2025-10-12' },
  nowRange: { from: '2026-01-05', to: '2026-01-11' },
  rows: [
    { name: 'Todas', before: 31.5, now: 34, change: 2.5 },
    { name: 'Pierna', before: 9, now: 8.5, change: -0.5 },
    { name: 'Core', before: 0, now: 0, change: 0 },
  ],
  format: upToOne.format,
};
const show = (props: Partial<Props> = {}) => render(<ComparisonTable {...sets} {...props} />);
const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map(({ textContent }) => textContent);
const headers = () => screen.getAllByRole('columnheader').map(({ textContent }) => textContent);

describe('ComparisonTable', () => {
  it('has a row for each name, in the order it receives, with the three figures', () => {
    show();
    const [, ...rows] = screen.getAllByRole('row');
    expect(rows.map((row) => [within(row).getByRole('rowheader').textContent, ...cells(row)])).toEqual([
      ['Todas', '31.5', '34', '+2.5'],
      ['Pierna', '9', '8.5', '−0.5'],
      ['Core', '0', '0', 'Igual'],
    ]);
  });

  it('a screen reader has the name of the table and of each column', () => {
    show();
    expect(screen.getByRole('table', { name: 'Series por semana, antes y ahora' })).toBeInTheDocument();
    expect(headers()).toEqual(['Por semana', 'Antes', 'Ahora', 'Cambio']);
  });

  it('the change looks the same up, down and without a change', () => {
    const { container } = show();
    const [, ...rows] = screen.getAllByRole('row');
    const looks = rows.map((row) => within(row).getAllByRole('cell')[2].className);
    expect(new Set(looks).size).toBe(1);
    expect(looks[0]).not.toMatch(/text-(?!sm|base|right|\[)/);
    expect(container.querySelector('svg')).not.toBeInTheDocument();
  });

  it('says the weeks only when it compares the first with the last one', () => {
    const { rerender } = show();
    expect(screen.queryByText(/ene/)).not.toBeInTheDocument();
    rerender(<ComparisonTable {...sets} kind="first_last" />);
    expect(headers()).toEqual(['Por semana', 'Antes 6 al 12 oct 2025', 'Ahora 5 al 11 ene', 'Cambio']);
  });

  it('says the year of a week that is not of this year, also the latest one', () => {
    show({ kind: 'first_last', asOf: '2027-01-10', nowRange: { from: '2026-12-21', to: '2026-12-27' } });
    expect(headers()).toEqual(['Por semana', 'Antes 6 al 12 oct 2025', 'Ahora 21 al 27 dic 2026', 'Cambio']);
  });

  it('without enough data says so in place of the table', () => {
    show({ status: 'no_data_to_compare', rows: [], beforeRange: null, nowRange: null, kind: 'first_last' });
    expect(screen.getByText('Sin datos para comparar')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
