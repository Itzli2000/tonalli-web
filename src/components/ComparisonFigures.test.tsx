import { render, screen } from '@testing-library/react';
import type { ComparedMetric } from '@/change';
import { duration, oneDecimal } from '@/numbers';
import { ComparisonFigures } from './ComparisonFigures';

const weight: ComparedMetric = {
  status: 'ok',
  before: 82.3,
  now: 80.9,
  change: -1.4,
  beforeRange: { from: '2025-10-06', to: '2025-10-12' },
  nowRange: { from: '2026-01-05', to: '2026-01-11' },
};
const show = (metric: Partial<ComparedMetric> = {}, props: Partial<Parameters<typeof ComparisonFigures>[0]> = {}) =>
  render(<ComparisonFigures comparison={{ ...weight, ...metric }} kind="average" asOf="2026-01-12" format={oneDecimal.format} unit="kg" {...props} />);
const texts = (role: string) => screen.getAllByRole(role).map(({ textContent }) => textContent);
const change = () => screen.getAllByRole('definition')[2];

describe('ComparisonFigures', () => {
  it('has the three figures, each one with its name', () => {
    show();
    expect(texts('term')).toEqual(['Antes', 'Ahora', 'Cambio']);
    expect(texts('definition')).toEqual(['82.3 kg', '80.9 kg', '−1.4 kg']);
    // A screen reader takes the name from the group of each figure.
    const names = screen.getAllByRole('definition').map((figure) => figure.parentElement?.querySelector('dt')?.textContent);
    expect(names).toEqual(['Antes', 'Ahora', 'Cambio']);
  });

  it('body fat changes in points', () => {
    show({ before: 21.1, now: 20.1, change: -1 }, { unit: '%', changeUnit: 'puntos' });
    expect(texts('definition')).toEqual(['21.1 %', '20.1 %', '−1.0 puntos']);
  });

  it('sleep is in hours and minutes', () => {
    show({ before: 399, now: 412, change: 13 }, { format: duration, unit: undefined });
    expect(texts('definition')).toEqual(['6 h 39 min', '6 h 52 min', '+13 min']);
  });

  it('0 is a value', () => {
    show({ before: 0, now: 0, change: 0 }, { unit: undefined });
    expect(texts('definition')).toEqual(['0.0', '0.0', 'Igual']);
  });

  it('the change looks the same up, down and without a change', () => {
    const looks = [2, -2, 0].map((value) => {
      const { container, unmount } = show({ change: value });
      const look = change().className;
      expect(look).not.toMatch(/text-(?!sm|base|right|\[)/);
      expect(container.querySelector('svg')).not.toBeInTheDocument();
      unmount();
      return look;
    });
    expect(new Set(looks).size).toBe(1);
  });

  it('says the weeks only when it compares the first with the last one', () => {
    const { unmount } = show();
    expect(screen.queryByText(/ene/)).not.toBeInTheDocument();
    unmount();
    show({}, { kind: 'first_last' });
    expect(texts('term')).toEqual(['Antes 6 al 12 oct 2025', 'Ahora 5 al 11 ene', 'Cambio']);
  });

  it('says the year of a week that is not of this year, also the latest one', () => {
    show({ beforeRange: { from: '2025-10-06', to: '2025-10-12' }, nowRange: { from: '2026-12-28', to: '2027-01-03' } }, { kind: 'first_last', asOf: '2027-01-10' });
    expect(texts('term')).toEqual(['Antes 6 al 12 oct 2025', 'Ahora 28 dic 2026 al 3 ene', 'Cambio']);
  });

  it('without enough data says so in place of the figures', () => {
    show({ status: 'no_data_to_compare', before: null, now: null, change: null, beforeRange: null, nowRange: null }, { kind: 'first_last' });
    expect(screen.getByText('Sin datos para comparar')).toBeInTheDocument();
    expect(screen.queryByRole('term')).not.toBeInTheDocument();
    expect(screen.queryByRole('definition')).not.toBeInTheDocument();
  });
});
