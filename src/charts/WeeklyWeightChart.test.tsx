import { render, screen } from '@testing-library/react';
import type { Home } from '@/api/home';
import { makeSeries } from '../test/home';
import { WeeklyWeightChart } from './WeeklyWeightChart';

type Range = Home['usualRange'];
const RANGE = { low: 80, high: 81.1 };

function draw(values: (number | null)[], { range = RANGE as Range, limit = 82 as number | null, low = [] as number[] } = {}) {
  const { container } = render(<WeeklyWeightChart series={makeSeries(values, low)} usualRange={range} limitKg={limit} />);
  return {
    container,
    /** Pieces of the line: one "M" (move to) starts each. */
    pieces: (container.querySelector('[data-testid="line"]')?.getAttribute('d')?.match(/M/g) ?? []).length,
    count: (id: string) => container.querySelectorAll(`[data-testid="${id}"]`).length,
  };
}
const FULL = [81.1, 81, 80.9, 80.8, 80.7, 80.6, 80.5, 80.4, 80.3, 80.2, 80.1, 80];

describe('WeeklyWeightChart', () => {
  it('draws one line, the usual range, the limit and the months', () => {
    const { pieces, count } = draw(FULL);
    expect(pieces).toBe(1);
    expect(count('gap')).toBe(0);
    expect(screen.getByText('Tu rango habitual')).toBeInTheDocument();
    expect(screen.getByText('Límite 82 kg')).toBeInTheDocument();
    // The series starts on October 20: October, November, December and January.
    expect(['oct', 'nov', 'dic', 'ene'].map((m) => screen.getByText(m).textContent)).toHaveLength(4);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Peso semanal de las últimas 12 semanas: de 81.1 a 80.0 kg. Límite 82 kg.',
    );
  });

  it('cuts the line at a gap and names it', () => {
    const { pieces, count } = draw([81.1, 81, 80.9, 80.8, null, null, null, 80.4, 80.3, 80.2, 80.1, 80]);
    expect(pieces).toBe(2);
    expect(count('gap')).toBe(1);
    expect(screen.getByText('Sin pesajes')).toBeInTheDocument();
    expect(screen.getByText('3 semanas')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(/Sin pesajes, 3 semanas\.$/);
  });

  it('names a gap that is too narrow for its label under the chart', () => {
    draw([81.1, 81, 80.9, 80.8, null, 80.6, 80.5, 80.4, 80.3, 80.2, 80.1, 80]);
    expect(screen.getByText('Sin pesajes, 1 semana: 17 al 23 de noviembre')).toBeInTheDocument();
    expect(screen.queryByText('Sin pesajes')).not.toBeInTheDocument();
  });

  it('gives the dates of the whole gap, not only of its first week', () => {
    draw([81.1, 81, 80.9, null, null, 80.6, 80.5, 80.4, 80.3, 80.2, 80.1, 80]);
    expect(screen.getByText('Sin pesajes, 2 semanas: 10 al 23 de noviembre')).toBeInTheDocument();
  });

  it('marks weeks with few weigh-ins and weeks between two gaps', () => {
    const { count } = draw([81.1, null, 80.9, null, 80.7, 80.6, 80.5, 80.4, 80.3, 80.2, 80.1, 80], { low: [5] });
    expect(count('low-confidence')).toBe(1);
    // Weeks 0 and 2 have no neighbour to draw a line to.
    expect(count('alone')).toBe(2);
    expect(screen.getByText('Punto hueco: semana con pocos pesajes')).toBeInTheDocument();
  });

  it('without a limit draws no limit line', () => {
    const { count } = draw(FULL, { limit: null });
    expect(count('limit')).toBe(0);
    expect(screen.getByRole('img')).toHaveAccessibleName('Peso semanal de las últimas 12 semanas: de 81.1 a 80.0 kg.');
  });

  it('with one week and nothing else draws its point without NaN', () => {
    const { container, count } = draw([...Array<null>(11).fill(null), 80], { range: null, limit: null });
    expect(count('last')).toBe(1);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });

  it('without weigh-ins says so instead of drawing', () => {
    draw(Array<null>(12).fill(null), { range: null });
    expect(screen.getByText('Sin pesajes en las últimas 12 semanas')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
