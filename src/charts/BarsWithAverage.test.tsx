import { act, fireEvent, render, screen } from '@testing-library/react';
import { whole } from '@/numbers';
import { days, makeActivity, without } from '@/test/activity';
import { BarsWithAverage } from './BarsWithAverage';

const steps = days(9000, 2500);
type Props = Parameters<typeof BarsWithAverage>[0];

function draw(values = steps, props: Partial<Props> = {}) {
  const { stepsBars, stepsAvg7 } = makeActivity({ steps: values });
  const { container } = render(
    <BarsWithAverage
      name="Pasos" bars={stepsBars} averages={stepsAvg7} barName="Pasos" averageName="Promedio de 7 días" averageOfBars
      lineLabel="Promedio" goal={10000} format={whole.format} {...props}
    />,
  );
  return {
    container,
    description: screen.getByRole('img').getAttribute('aria-label'),
    bars: container.querySelectorAll('[data-testid=bar]').length,
    pieces: container.querySelector('.recharts-line-curve')?.getAttribute('d')?.match(/M/g)?.length,
    hatched: container.querySelectorAll('.recharts-reference-area').length,
    label: () => container.querySelector('.recharts-tooltip-wrapper'),
  };
}

describe('BarsWithAverage', () => {
  it('draws 9 weeks and 27 days with their average, and names each mark on it', () => {
    const { bars, pieces, hatched } = draw();
    expect(bars).toBe(36);
    expect(pieces).toBe(1);
    expect(hatched).toBe(0);
    for (const text of ['Promedio', 'Meta', '10,000', '5,000', '18 oct', '20 dic', '15 ene']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it('breaks the line and hatches the week without data', () => {
    const { bars, pieces, hatched } = draw(without(steps, [21, 27]));
    expect(bars).toBe(35);
    expect(pieces).toBe(2);
    expect(hatched).toBe(1);
  });

  it('hatches one missing day, and the average goes on', () => {
    const { pieces, hatched } = draw(without(steps, [80, 80]));
    expect(pieces).toBe(1);
    expect(hatched).toBe(1);
  });

  it('gives a dot to an average between two gaps, which has no line', () => {
    draw(without(steps, [21, 27], [35, 41]));
    expect(screen.getAllByTestId('alone')).toHaveLength(1);
  });

  it('the text of the scale stays out of the plot', () => {
    const { container } = draw();
    const plotLeft = Math.min(...[...container.querySelectorAll('[data-testid=bar]')].map((bar) => Number(bar.getAttribute('x'))));
    for (const text of ['Meta', '10,000', '5,000']) {
      const label = screen.getByText(text);
      expect(Number(label.getAttribute('x')) + text.length * 6.6).toBeLessThan(plotLeft);
    }
  });

  it('without a goal draws a scale of up to three lines', () => {
    const { container } = draw(steps, { goal: undefined });
    expect(screen.queryByText('Meta')).not.toBeInTheDocument();
    for (const text of ['5,000', '10,000', '15,000']) expect(screen.getByText(text)).toBeInTheDocument();
    // Those three and the base.
    expect(container.querySelectorAll('.recharts-reference-line')).toHaveLength(4);
  });

  it('without a text for the line draws no line', () => {
    const { pieces } = draw(steps, { lineLabel: undefined });
    expect(pieces).toBeUndefined();
  });

  it('describes itself in words', () => {
    const { stepsBars } = makeActivity({ steps });
    const values = stepsBars.map(({ value }) => value!);
    const { description } = draw(without(steps, [80, 80]));
    expect(description).toContain('Pasos del 18 de octubre al 15 de enero: 9 semanas y 27 días');
    expect(description).toContain(`Barras de ${whole.format(Math.min(...values))} a ${whole.format(Math.max(...values))}`);
    expect(description).toMatch(/Promedio de 7 días: de [\d,]+ a [\d,]+, el último [\d,]+/);
    expect(description).toMatch(/Meta: 10,000\.$/);
  });

  it('reads a week with its dates and one figure, and a day with its value and its average', () => {
    const { label } = draw(without(steps, [80, 80]));
    const chart = screen.getByRole('img');
    const next = (times: number) => {
      for (let i = 0; i < times; i++) fireEvent.keyDown(chart, { key: 'ArrowRight' });
    };
    act(() => chart.focus());
    expect(label()).toHaveTextContent(/^18 al 24 de octubrePromedio[\d,]+$/);
    next(9);
    expect(label()).toHaveTextContent(/^20 de diciembrePasos[\d,]+Promedio[\d,]+$/);
    next(17);
    expect(label()).toHaveTextContent(/^6 de eneroPasosSin datosPromedio[\d,]+$/);
  });

  it('when the bars and the average are different things, a week has both', () => {
    const { label } = draw(steps, { averageOfBars: false, barName: 'Activas', lineLabel: 'Total' });
    act(() => screen.getByRole('img').focus());
    expect(label()).toHaveTextContent(/^18 al 24 de octubreActivas[\d,]+Total[\d,]+$/);
  });

  it('moves only when asked to, and only if motion is welcome', () => {
    const moving = ({ container }: { container: HTMLElement }) => container.querySelectorAll('[class*="motion-safe:animate-"]').length;
    // 36 bars, what uncovers the line, its last dot and its text.
    expect(moving(draw(steps, { animate: true }))).toBe(39);
  });

  it('does not move by default', () => {
    expect(draw().container.querySelectorAll('[class*="motion-safe:animate-"]')).toHaveLength(0);
  });
});
