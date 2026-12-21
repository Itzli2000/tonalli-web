import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { compared, makeActivity, noMonths, notCompared, withComparisons } from '@/test/activity';
import type { Activity } from '@/api/activity';
import { FitnessCard } from './FitnessCard';

type Options = Parameters<typeof makeActivity>[0];
const vo2max = [40.1, 40, 40.4, 40.6, 41, 40.9, 41.3, 41.5, 41.4, 41.8, 42, 42.3];
/** The same months without data in those positions. */
const missing = (values: (number | null)[], ...positions: number[]) =>
  values.map((value, i) => (positions.includes(i) ? null : value));

/** The 12 months go from February 2025 to January 2026. */
function draw(options: Options = {}) {
  render(<FitnessCard months={makeActivity(options).fitnessMonthly} />);
}
const metric = (name: string) => screen.getByRole('heading', { level: 3, name }).closest<HTMLElement>('section')!;
const pieces = (name: string) =>
  metric(name).querySelector('.recharts-line-curve')?.getAttribute('d')?.match(/M/g)?.length;
const hatched = (name: string) => metric(name).querySelectorAll('.recharts-reference-area').length;

describe('FitnessCard', () => {
  it('shows the current month, with the first one and its year as the reference', () => {
    draw();
    expect(metric('VO2max')).toHaveTextContent('42.3');
    expect(metric('VO2max')).toHaveTextContent('40.1 en febrero de 2025');
    expect(metric('FC en reposo')).toHaveTextContent('59 lpm');
    expect(metric('FC en reposo')).toHaveTextContent('63 lpm en febrero de 2025');
    expect(metric('HRV (SDNN)')).toHaveTextContent('48 ms');
    expect(metric('HRV (SDNN)')).toHaveTextContent('41 ms en febrero de 2025');
  });

  it('leaves out the year when it is the same as the current one', () => {
    draw({ asOf: '2026-12-20' });
    expect(within(metric('VO2max')).getByText('40.1 en enero')).toBeInTheDocument();
  });

  it('the reference is the first month with data', () => {
    draw({ vo2max: missing(vo2max, 0, 1) });
    expect(metric('VO2max')).toHaveTextContent('40.4 en abril de 2025');
  });

  it('keeps the decimal of a round VO2max', () => {
    draw({ vo2max: vo2max.with(11, 42) });
    expect(within(metric('VO2max')).getByText('42.0')).toBeInTheDocument();
  });

  it('draws one line for each metric, with a dot on the current month', () => {
    draw();
    for (const name of ['VO2max', 'FC en reposo', 'HRV (SDNN)']) {
      expect(pieces(name)).toBe(1);
      expect(hatched(name)).toBe(0);
      expect(within(metric(name)).getAllByTestId('last')).toHaveLength(1);
      for (const month of ['feb', 'may', 'ago', 'nov', 'ene']) expect(within(metric(name)).getByText(month)).toBeInTheDocument();
    }
    expect(screen.queryByText(/Sin datos/)).not.toBeInTheDocument();
  });

  it('breaks the line on a missing month, hatches it and names it', () => {
    draw({ vo2max: missing(vo2max, 3) });
    expect(pieces('VO2max')).toBe(2);
    expect(hatched('VO2max')).toBe(1);
    expect(hatched('FC en reposo')).toBe(0);
    expect(screen.getByText('Sin datos de VO2max: mayo')).toBeInTheDocument();
  });

  it('gives a dot to a month between two gaps, which has no line', () => {
    draw({ vo2max: missing(vo2max, 3, 5) });
    expect(within(metric('VO2max')).getAllByTestId('alone')).toHaveLength(1);
  });

  it('names the metrics with the same missing months together, and counts them when they are many', () => {
    const many = [0, 1, 2, 3];
    draw({ vo2max: missing(vo2max, 3, 5), restingHr: missing(Array(12).fill(60), ...many), hrvSdnn: missing(Array(12).fill(45), ...many) });
    expect(
      screen.getByText('Sin datos de VO2max: mayo y julio. Sin datos de FC en reposo y HRV (SDNN): 4 de 12 meses'),
    ).toBeInTheDocument();
  });

  it('without the current month does not show an older figure as if it were the current one', () => {
    draw({ vo2max: missing(vo2max, 11) });
    const card = within(metric('VO2max'));
    expect(card.getByText('Sin datos en enero')).toBeInTheDocument();
    expect(card.getByText('40.1 en febrero de 2025, 42.0 en diciembre de 2025')).toBeInTheDocument();
    expect(card.getAllByTestId('last')).toHaveLength(1);
  });

  it('with only the current month says there is nothing to compare with', () => {
    draw({ vo2max: missing(vo2max, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10) });
    expect(within(metric('VO2max')).getByText('Sin datos para comparar')).toBeInTheDocument();
    expect(within(metric('VO2max')).getByText('42.3')).toBeInTheDocument();
  });

  it('with only one older month says it once', () => {
    draw({ vo2max: missing(vo2max, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11) });
    expect(within(metric('VO2max')).getByText('42.0 en diciembre de 2025')).toBeInTheDocument();
  });

  it('a metric without data has no chart, and the note does not repeat it', () => {
    draw({ vo2max: noMonths });
    expect(metric('VO2max')).toHaveTextContent('Sin datos en estos 12 meses');
    expect(within(metric('VO2max')).queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin datos de VO2max/)).not.toBeInTheDocument();
    expect(within(metric('FC en reposo')).getByRole('img')).toBeInTheDocument();
  });

  it('without any metric shows one message', () => {
    draw({ vo2max: noMonths, restingHr: noMonths, hrvSdnn: noMonths });
    expect(screen.getByText('Sin datos de condición física en estos 12 meses')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });

  it('describes each chart in words', () => {
    draw({ restingHr: [63, 64, 63, null, 62, 61, 62, 60, 60, 59, 60, 59] });
    expect(within(metric('FC en reposo')).getByRole('img')).toHaveAccessibleName(
      'FC en reposo por mes, de febrero de 2025 a enero de 2026. De 59\u00a0lpm a 64\u00a0lpm, el último 59\u00a0lpm en enero de 2026. Sin datos: mayo de 2025.',
    );
  });

  it('reads a month with its value, and one without it', () => {
    draw({ hrvSdnn: [41, 40, 42, 43, 42, 44, 44, 45, 45, 46, null, 48] });
    const chart = within(metric('HRV (SDNN)')).getByRole('img');
    const label = () => metric('HRV (SDNN)').querySelector('.recharts-tooltip-wrapper');
    act(() => chart.focus());
    expect(label()).toHaveTextContent('febrero de 2025');
    expect(label()).toHaveTextContent('41 ms');
    for (let i = 0; i < 10; i++) fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(label()).toHaveTextContent('diciembre de 2025');
    expect(label()).toHaveTextContent('Sin datos');
  });

  describe('with "Comparar"', () => {
    function drawCompared(metrics: Parameters<typeof withComparisons>[1] = {}, key: Activity['period']['key'] = '90d', kind?: 'average' | 'first_last') {
      const activity = withComparisons(makeActivity({ key, asOf: '2026-12-20' }), metrics, kind);
      render(<FitnessCard months={activity.fitnessMonthly} compared={{ ...activity.comparison!, ...activity.comparisons!, asOf: activity.asOf, key }} />);
    }

    it('shows before, now and change under each chart, in place of the other month', () => {
      drawCompared({ restingHr: compared(61, 59) });
      const resting = within(metric('FC en reposo'));
      expect(resting.getByText('Antes').nextElementSibling).toHaveTextContent('61 lpm');
      expect(resting.getByText('Ahora').nextElementSibling).toHaveTextContent('59 lpm');
      expect(resting.getByText('Cambio').nextElementSibling).toHaveTextContent('−2 lpm');
      expect(metric('FC en reposo')).not.toHaveTextContent(/ en enero/);
      expect(within(metric('VO2max')).getByText('Cambio').nextElementSibling).toHaveTextContent('+1.1');
    });

    it.each([
      ['7d', 'los 7 días'],
      ['30d', 'los 30 días'],
      ['90d', 'los 90 días'],
      ['ytd', 'lo que va del año'],
      ['all', 'todo tu historial'],
      ['custom', 'las fechas que elegiste'],
    ] as const)('in %s says that the lines are of 12 months and the comparison of %s', (key, text) => {
      drawCompared({}, key);
      expect(screen.getByText(`Las líneas son de 12 meses; la comparación, de ${text}.`)).toBeInTheDocument();
    });

    it('a metric without enough data says so, and the others compare', () => {
      drawCompared({ vo2max: notCompared });
      expect(within(metric('VO2max')).getByText('Sin datos para comparar')).toBeInTheDocument();
      expect(within(metric('HRV (SDNN)')).getByText('Cambio').nextElementSibling).toHaveTextContent('+2 ms');
    });

    it('first against last week says the dates of each', () => {
      drawCompared({
        hrvSdnn: { ...compared(40, 43), beforeRange: { from: '2026-01-05', to: '2026-01-11' }, nowRange: { from: '2026-12-14', to: '2026-12-20' } },
      }, 'ytd', 'first_last');
      expect(within(metric('HRV (SDNN)')).getByText('Antes')).toHaveTextContent('5 al 11 ene');
      expect(within(metric('HRV (SDNN)')).getByText('Ahora')).toHaveTextContent('14 al 20 dic');
    });
  });

  it('without "Comparar" has no subtitle and keeps the month to compare with', () => {
    draw({ asOf: '2026-12-20' });
    expect(screen.queryByText(/Las líneas son/)).not.toBeInTheDocument();
    expect(screen.queryByText('Antes')).not.toBeInTheDocument();
    expect(within(metric('VO2max')).getByText('40.1 en enero')).toBeInTheDocument();
  });
});
