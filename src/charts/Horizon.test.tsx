import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeSeries } from '@/test/home';
import { Horizon } from './Horizon';

const falling = [81.6, 81.5, 81.2, 81.3, 81, 80.9, 81, 80.6, 80.5, 80.6, 80.2, 80.1];
const rising = [81, 81.1, 81.3, 81.2, 81.5, 81.6, 81.8, 81.9, 82, 82.2, 82.3, 82.4];
const twoGapWeeks = falling.map((value, week) => (week === 2 || week === 3 ? null : value));
const twoWeeks = falling.map((value, week) => (week < 10 ? null : value));

function draw(values: (number | null)[], marginKg: number, lowConfidence: number[] = []) {
  const { container } = render(<Horizon series={makeSeries(values, lowConfidence)} marginKg={marginKg} limitKg={82} animate />);
  const line = container.querySelector('.recharts-line-curve');
  return {
    container,
    description: screen.getByRole('img').getAttribute('aria-label'),
    pieces: line?.getAttribute('d')?.match(/M/g)?.length,
    hatched: container.querySelectorAll('.recharts-reference-area').length,
  };
}

describe('Horizon', () => {
  it('draws 12 weeks under the limit and says the margin', () => {
    const { description, pieces, hatched } = draw(falling, 1.9);
    expect(description).toBe(
      'Horizonte: tu peso está 1.9 kg debajo del límite de 82 kg. Peso semanal de las últimas 12 semanas: de 81.6 a 80.1 kg.',
    );
    expect(screen.getByText('Límite 82 kg')).toBeInTheDocument();
    expect(screen.getByTestId('margin')).toHaveTextContent('1.9 kg de margen');
    expect(screen.getByText('81.6')).toBeInTheDocument();
    expect(pieces).toBe(1);
    expect(hatched).toBe(0);
    expect(screen.getByTestId('last')).toBeInTheDocument();
  });

  it('above the limit says so in words', () => {
    const { description } = draw(rising, -0.4);
    expect(description).toMatch(/^Horizonte: tu peso está 0.4 kg arriba del límite de 82 kg\./);
    expect(screen.getByTestId('margin')).toHaveTextContent('0.4 kg arriba del límite');
  });

  it('with no margin says that the weight is on the limit', () => {
    const { description } = draw(Array(12).fill(82), 0);
    expect(description).toMatch(/^Horizonte: tu peso está en el límite de 82 kg\./);
    expect(screen.getByTestId('margin')).toHaveTextContent(/^En el límite$/);
  });

  it('breaks the line at the weeks without weigh-ins, and dates them under the chart', () => {
    const { description, pieces, hatched } = draw(twoGapWeeks, 1.9);
    expect(pieces).toBe(2);
    expect(hatched).toBe(1);
    expect(screen.getByText('Sin pesajes')).toBeInTheDocument();
    expect(screen.getByText('Sin pesajes: 3 al 16 de noviembre')).toBeInTheDocument();
    expect(description).toMatch(/Sin pesajes: 3 al 16 de noviembre\.$/);
  });

  it('a gap too narrow for its label is only named under the chart', () => {
    draw(falling.map((value, week) => (week === 5 ? null : value)), 1.9);
    expect(screen.queryByText('Sin pesajes')).not.toBeInTheDocument();
    expect(screen.getByText('Sin pesajes: 24 al 30 de noviembre')).toBeInTheDocument();
  });

  it('with fewer than 3 weeks hatches the rest as "Aún sin pesajes"', () => {
    const { hatched } = draw(twoWeeks, 1.9);
    expect(hatched).toBe(1);
    expect(screen.getByText('Aún sin pesajes')).toBeInTheDocument();
    expect(screen.queryByText(/^Sin pesajes/)).not.toBeInTheDocument();
    expect(screen.queryByText('80.2')).not.toBeInTheDocument();
  });

  it('before the first complete week keeps the limit and the margin', () => {
    const { description } = draw(Array(12).fill(null), 1.2);
    expect(screen.getByText('Aún sin pesajes')).toBeInTheDocument();
    expect(screen.getByTestId('margin')).toHaveTextContent('1.2 kg de margen');
    expect(screen.queryByTestId('last')).not.toBeInTheDocument();
    expect(description).not.toMatch(/NaN|null|undefined/);
  });

  it('marks the weeks with few weigh-ins with a hollow dot and says what it means', () => {
    const { description } = draw(falling, 1.9, [3, 6]);
    const dots = screen.getAllByTestId('low-confidence');
    expect(dots).toHaveLength(2);
    expect(dots[0]).toHaveClass('fill-background', 'stroke-series');
    expect(screen.getByTestId('last')).toHaveClass('fill-series');
    expect(screen.getByText('Punto hueco: semana con pocos pesajes')).toBeInTheDocument();
    expect(description).toMatch(/Semanas con pocos pesajes: 10 al 16 de noviembre, 1 al 7 de diciembre\.$/);
  });

  it('the last dot is hollow too when its week has few weigh-ins', () => {
    draw(falling, 1.9, [11]);
    expect(screen.getByTestId('last')).toHaveClass('fill-background', 'stroke-series');
    expect(screen.queryByTestId('low-confidence')).not.toBeInTheDocument();
  });

  it('gives a dot to a week between two gaps, which has no line', () => {
    draw(falling.map((value, week) => (week === 4 || week === 6 ? null : value)), 1.9);
    expect(screen.getAllByTestId('alone')).toHaveLength(1);
  });

  it('reads a week with its dates and its value', () => {
    const { container } = draw(twoGapWeeks, 1.9, [4]);
    const chart = screen.getByRole('img');
    const label = () => container.querySelector('.recharts-tooltip-wrapper');
    act(() => chart.focus());
    expect(label()).toHaveTextContent('20 al 26 de octubre81.6 kg');
    const next = () => fireEvent.keyDown(chart, { key: 'ArrowRight' });
    next();
    next();
    expect(label()).toHaveTextContent('3 al 9 de noviembreSin pesajes');
    next();
    next();
    expect(label()).toHaveTextContent('17 al 23 de noviembre81.0 kgSemana con pocos pesajes');
  });

  it('reading a week with few weigh-ins keeps its dot hollow', () => {
    const { container } = draw(falling, 1.9, [0]);
    act(() => screen.getByRole('img').focus());
    expect(container.querySelector('.recharts-active-dot circle')).toHaveClass('fill-background', 'stroke-series');
  });

  it('moves only when asked to, and only if motion is welcome', () => {
    const show = (animate: boolean) => render(<Horizon series={makeSeries(falling)} marginKg={1.9} limitKg={82} animate={animate} />);
    const moving = ({ container }: { container: HTMLElement }) => container.querySelectorAll('[class*="motion-safe:animate-"]').length;
    // What uncovers the line and its light, the dot and the margin text.
    expect(moving(show(true))).toBe(3);
    expect(moving(show(false))).toBe(0);
  });

  it('without a limit draws the line and says nothing about a limit', () => {
    const { container } = render(<Horizon series={makeSeries(falling)} marginKg={null} limitKg={null} />);
    expect(screen.getByRole('img')).toHaveAccessibleName('Horizonte. Peso semanal de las últimas 12 semanas: de 81.6 a 80.1 kg.');
    expect(container.querySelector('.recharts-line-curve')).toBeInTheDocument();
    expect(container.querySelector('.recharts-reference-line')).not.toBeInTheDocument();
    expect(screen.queryByText(/Límite/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('margin')).not.toBeInTheDocument();
  });

  it('with a limit and no weigh-in yet has no margin to say', () => {
    render(<Horizon series={makeSeries(Array<null>(12).fill(null))} marginKg={null} limitKg={82} />);
    expect(screen.getByRole('img')).toHaveAccessibleName('Horizonte: límite de 82 kg. Aún sin pesajes.');
    expect(screen.getByText('Límite 82 kg')).toBeInTheDocument();
    expect(screen.queryByTestId('margin')).not.toBeInTheDocument();
  });

  // Safari measures a CSS clip-path from each shape's own box, and the line would fall behind its light.
  it('uncovers the line and its light with the same clip', () => {
    const { container } = draw(falling, 1.9);
    const clip = container.querySelector('clipPath:has(.motion-safe\\:animate-draw)')?.id;
    expect(clip).toBeTruthy();
    for (const mark of ['.recharts-area-area', '.recharts-line-curve']) {
      expect(container.querySelector(mark)).toHaveAttribute('clip-path', `url(#${clip})`);
    }
  });
});
