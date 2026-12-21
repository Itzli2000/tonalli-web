import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Activity } from '@/api/activity';
import { emptyActivity, makeActivity } from '@/test/activity';
import { LastDaysCard } from './LastDaysCard';

type Day = Activity['last14'][number];
const full: Day = {
  day: '2026-01-15', activeKcal: 470, basalKcal: 1890, totalKcal: 2360, steps: 11188, exerciseMin: 37, sleepMin: 428,
};
const noWatch = { activeKcal: null, basalKcal: null, totalKcal: null, steps: null, exerciseMin: null };

/** What the row of that day says after its date. */
function cells(day: string) {
  const row = screen.getByRole('rowheader', { name: day }).closest('tr')!;
  return within(row).getAllByRole('cell').map((cell) => cell.textContent);
}

/** jsdom has no layout, so the widths are given. */
function widths(table: number, card: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(table);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(card);
}

describe('LastDaysCard', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the 14 days, newest first', () => {
    render(<LastDaysCard days={makeActivity().last14} />);
    const names = screen.getAllByRole('rowheader').map((cell) => cell.textContent);
    expect(names).toHaveLength(14);
    expect([names[0], names[1], names[13]]).toEqual(['15 ene', '14 ene', '2 ene']);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Día', 'Activas', 'Basal', 'Total', 'Pasos', 'Ejercicio', 'Sueño',
    ]);
    expect(screen.getByRole('table', { name: 'Últimos 14 días' })).toBeInTheDocument();
  });

  it('writes each value with its format', () => {
    render(<LastDaysCard days={[full]} />);
    expect(cells('15 ene')).toEqual(['470', '1,890', '2,360', '11,188', '37 min', '7 h 8 min']);
  });

  it('a missing value says so, and 0 is a value', () => {
    render(<LastDaysCard days={[{ ...full, exerciseMin: 0, sleepMin: null }]} />);
    expect(cells('15 ene')).toEqual(['470', '1,890', '2,360', '11,188', '0 min', 'Sin datos']);
  });

  it('a day without the watch says it once', () => {
    render(<LastDaysCard days={[{ ...full, ...noWatch, sleepMin: null }, { ...full, day: '2026-01-16' }]} />);
    expect(cells('15 ene')).toEqual(['Sin datos del reloj']);
  });

  it('a day without the watch keeps its sleep', () => {
    render(<LastDaysCard days={[{ ...full, ...noWatch }]} />);
    expect(cells('15 ene')).toEqual(['Sin datos del reloj', '7 h 8 min']);
  });

  // Steps can come from the phone.
  it('a day with only steps keeps them', () => {
    render(<LastDaysCard days={[{ ...full, ...noWatch, steps: 5200 }]} />);
    expect(cells('15 ene')).toEqual(['Sin datos', 'Sin datos', 'Sin datos', '5,200', 'Sin datos', '7 h 8 min']);
  });

  it('without a single value shows one message', () => {
    render(<LastDaysCard days={emptyActivity.last14} />);
    expect(screen.getByText('Sin datos en estos 14 días')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('when the table is wider than its card, the keyboard can scroll it and a fade says there is more', () => {
    widths(560, 340);
    render(<LastDaysCard days={[full]} />);
    const region = screen.getByRole('region', { name: 'Últimos 14 días' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('more')).toBeInTheDocument();
    region.scrollLeft = 220;
    fireEvent.scroll(region);
    expect(screen.queryByTestId('more')).not.toBeInTheDocument();
    expect(region).toHaveAttribute('tabindex', '0');
  });

  it('when the table fits, there is nothing to scroll nor to focus', () => {
    widths(900, 900);
    render(<LastDaysCard days={[full]} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.queryByTestId('more')).not.toBeInTheDocument();
    expect(document.querySelector('[tabindex]')).toBeNull();
  });
});
