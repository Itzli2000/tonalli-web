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
      lineLabel="Promedio" goal={10000} format={whole.format} asOf="2026-01-15" {...props}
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

  it('names the average in the tooltip as asked, or as its line', () => {
    const { label } = draw(steps, { lineLabel: undefined, averageLabel: 'Promedio de 7 noches' });
    act(() => screen.getByRole('img').focus());
    fireEvent.keyDown(screen.getByRole('img'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('img'), { key: 'ArrowLeft' });
    expect(label()).toHaveTextContent('Promedio de 7 noches');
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

  describe('by period', () => {
    function drawPeriod(key: '7d' | '30d' | 'ytd' | 'all', asOf = '2026-12-20') {
      const { stepsBars, stepsAvg7 } = makeActivity({ key, asOf });
      return draw(steps, { bars: stepsBars, averages: stepsAvg7, asOf });
    }
    const rects = (container: HTMLElement) =>
      [...container.querySelectorAll('[data-testid=bar]')].map((bar) => ({ x: Number(bar.getAttribute('x')), width: Number(bar.getAttribute('width')) }));

    it.each([
      ['7', () => drawPeriod('7d').container],
      ['30', () => drawPeriod('30d').container],
      ['36', () => draw().container],
      ['37', () => {
        const { stepsBars, stepsAvg7 } = makeActivity({ steps });
        const short = { ...stepsBars[0], from: '2025-10-17', to: '2025-10-17' };
        return draw(steps, { bars: [short, ...stepsBars], averages: stepsAvg7 }).container;
      }],
    ])('%s bars fit without touching', (count, open) => {
      const bars = rects(open());
      expect(bars).toHaveLength(Number(count));
      for (let i = 1; i < bars.length; i++) expect(bars[i - 1].x + bars[i - 1].width).toBeLessThan(bars[i].x);
    });

    it('names the 7 days by their weekday and says it has 7 days', () => {
      const { description } = drawPeriod('7d');
      for (const day of ['lun', 'mié', 'dom']) expect(screen.getByText(day)).toBeInTheDocument();
      expect(description).toContain('Pasos del 14 al 20 de diciembre: 7 días.');
    });

    it('names fewer months when their years would touch', () => {
      const { container } = drawPeriod('all');
      const dates = [...container.querySelectorAll('text')].filter((text) => /^[a-z]{3}( \d{4})?$/.test(text.textContent ?? ''));
      const spans = dates.map((text) => {
        const width = text.textContent!.length * 6.8;
        const x = Number(text.getAttribute('x'));
        const anchor = text.getAttribute('text-anchor');
        const left = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
        return [left, left + width];
      });
      expect(spans.length).toBeGreaterThan(1);
      // 8 px apart at least.
      for (let i = 1; i < spans.length; i++) expect(spans[i][0] - spans[i - 1][1]).toBeGreaterThanOrEqual(8);
    });

    it('says one day in singular', () => {
      const { stepsBars, stepsAvg7 } = makeActivity({ key: '7d', asOf: '2026-12-20' });
      const { description } = draw(steps, { bars: stepsBars.slice(-1), averages: stepsAvg7, asOf: '2026-12-20' });
      expect(description).toContain('Pasos del 20 de diciembre: 1 día.');
    });

    it('reads a month with its name and year, and says it has 12 months', () => {
      const { label, description } = drawPeriod('ytd');
      expect(description).toContain('Pasos del 1 de enero al 20 de diciembre: 12 meses.');
      const chart = screen.getByRole('img');
      act(() => chart.focus());
      fireEvent.keyDown(chart, { key: 'ArrowRight' });
      fireEvent.keyDown(chart, { key: 'ArrowRight' });
      expect(label()).toHaveTextContent(/^marzo de 2026Pasos[\d,]+/);
    });

    it('over months, the line keeps one point per week, counted back from the last day', () => {
      const { container } = drawPeriod('ytd');
      const path = container.querySelector('[data-testid=weekly-line] path')!.getAttribute('d')!;
      expect(path.match(/[ML]/g)).toHaveLength(Math.ceil(354 / 7));
    });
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
