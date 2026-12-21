import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeProgress } from '@/test/exercise';
import { SessionLines } from './SessionLines';

function draw(options: Parameters<typeof makeProgress>[0] = {}, animate = false) {
  const { container } = render(<SessionLines points={makeProgress(options).points} today="2025-12-31" animate={animate} />);
  const pieces = (line: string) => container.querySelector(`.${line} .recharts-line-curve`)?.getAttribute('d')?.match(/M/g)?.length;
  return {
    container,
    description: screen.getByRole('img').getAttribute('aria-label'),
    oneRepMax: pieces('one-rep-max'),
    heaviest: pieces('heaviest'),
    label: () => container.querySelector('.recharts-tooltip-wrapper'),
  };
}
const place = (testId: string) => {
  const dot = screen.getByTestId(testId);
  return { x: Number(dot.getAttribute('cx')), y: Number(dot.getAttribute('cy')) };
};

describe('SessionLines', () => {
  it('draws both lines with their names, their scale and their dates', () => {
    const { oneRepMax, heaviest, description } = draw();
    expect([oneRepMax, heaviest]).toEqual([1, 1]);
    for (const text of ['1RM estimado', 'Peso más alto', '40 kg', '50 kg', '20 oct', 'nov', '24 nov']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(description).toBe(
      'Progresión en 6 sesiones, del 20 de octubre al 24 de noviembre. 1RM estimado: de 50 kg a 54.2 kg. ' +
        'Peso más alto: de 38 kg a 42.2 kg. Récords: 27 de octubre, 10 de noviembre, 24 de noviembre.',
    );
  });

  it('has a hollow circle only where the API says there is a record', () => {
    draw({ oneRepMax: [50, 60, 55, 70], recordsAt: [2] });
    const hollow = screen.getAllByTestId('record');
    expect(hollow).toHaveLength(1);
    expect(hollow[0]).toHaveClass('fill-card', 'stroke-series');
    expect(screen.getByTestId('last-one-rep-max')).toHaveClass('fill-series');
  });

  it('the last session is hollow too when it is a record', () => {
    draw({ recordsAt: [5] });
    expect(screen.getByTestId('last-one-rep-max')).toHaveClass('fill-card', 'stroke-series');
    expect(screen.getByTestId('last-heaviest')).toHaveClass('fill-muted-foreground');
  });

  it('a session without 1RM breaks its line and not the other one', () => {
    const { oneRepMax, heaviest } = draw({ oneRepMax: [50, 51, null, 53, 54], heaviest: [40, 40, 45, 41, 42], recordsAt: [] });
    expect([oneRepMax, heaviest]).toEqual([2, 1]);
  });

  it('a 1RM between two sessions without it has a dot', () => {
    draw({ oneRepMax: [50, null, 52, null, 54, 55], heaviest: [40, 40, 40, 40, 40, 40], recordsAt: [] });
    // The first one is alone too.
    expect(screen.getAllByTestId('alone')).toHaveLength(2);
  });

  it('without any 1RM draws only the weight', () => {
    const { description } = draw({ oneRepMax: [null, null], heaviest: [40, 42], recordsAt: [] });
    expect(screen.queryByText('1RM estimado')).not.toBeInTheDocument();
    expect(screen.queryByTestId('last-one-rep-max')).not.toBeInTheDocument();
    expect(description).not.toContain('1RM');
  });

  it('one session is two dots in the middle, without a line', () => {
    const { container } = draw({ oneRepMax: [50], heaviest: [40], recordsAt: [] });
    const [top, bottom] = [place('last-one-rep-max'), place('last-heaviest')];
    expect(top.x).toBe(bottom.x);
    expect(top.x).toBeGreaterThan(150);
    expect(top.x).toBeLessThan(220);
    expect(top.y).toBeLessThan(bottom.y);
    expect(container.querySelector('.recharts-line-curve')?.getAttribute('d') ?? '').not.toContain('L');
    // Recharts would draw its own dot over ours.
    expect(container.querySelectorAll('circle')).toHaveLength(2);
    expect(screen.getByText('20 oct')).toBeInTheDocument();
  });

  it('no name goes under the axis, also when every weight is 0', () => {
    draw({ oneRepMax: [0, 0], recordsAt: [] });
    const baselines = ['1RM estimado', 'Peso más alto'].map((name) => Number(screen.getByText(name).getAttribute('y')));
    expect(Math.max(...baselines)).toBeLessThan(200);
  });

  it('spaces the sessions by order, not by date', () => {
    const { points } = makeProgress({ oneRepMax: [50, 51, 52], recordsAt: [0, 1] });
    points[1].from = points[1].to = '2025-10-21';
    render(<SessionLines points={points} today="2025-12-31" />);
    const [first, second] = screen.getAllByTestId('record').map((dot) => Number(dot.getAttribute('cx')));
    expect(second - first).toBeCloseTo(place('last-one-rep-max').x - second);
  });

  it('reads a session with the keyboard', () => {
    const { label } = draw({ oneRepMax: [50, null, 54], heaviest: [40, 41, 42.5], recordsAt: [2] });
    const chart = screen.getByRole('img');
    act(() => chart.focus());
    expect(label()).toHaveTextContent('20 de octubre1RM estimado50 kgPeso más alto40 kg');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(label()).toHaveTextContent('27 de octubre1RM estimadoSin datosPeso más alto41 kg');
    expect(label()).not.toHaveTextContent('Récord');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(label()).toHaveTextContent('3 de noviembre1RM estimado54 kgPeso más alto42.5 kgRécord');
  });

  it('moves only when asked to, and only if motion is welcome', () => {
    const moving = (animate: boolean) => draw({}, animate).container.querySelectorAll('[class*="motion-safe:animate-"]').length;
    // What uncovers the lines, the three records and the last weight.
    expect(moving(true)).toBe(5);
    document.body.replaceChildren();
    expect(moving(false)).toBe(0);
  });

  describe('by month', () => {
    const month = (from: string, to: string, oneRepMaxKg: number | null, isRecord = false) => ({
      unit: 'month' as const, from, to, oneRepMaxKg, heaviestKg: oneRepMaxKg && oneRepMaxKg - 10, volumeKg: 1000, isRecord,
    });
    const points = [
      month('2025-06-10', '2025-06-30', 50),
      month('2025-07-01', '2025-07-31', 52, true),
      month('2025-09-01', '2025-09-30', 53),
      month('2025-10-01', '2025-10-20', 55, true),
    ];

    it('a month without sessions breaks the lines', () => {
      const { container } = render(<SessionLines points={points} today="2025-10-20" />);
      expect(container.querySelector('.one-rep-max .recharts-line-curve')?.getAttribute('d')?.match(/M/g)).toHaveLength(2);
    });

    it('marks a month with a record as a session with one, and says its month', () => {
      render(<SessionLines points={points} today="2025-10-20" />);
      expect(screen.getAllByTestId('record')).toHaveLength(1);
      expect(screen.getByRole('img')).toHaveAccessibleName(
        'Progresión en 4 meses, de junio a octubre. 1RM estimado: de 50 kg a 55 kg. Peso más alto: de 40 kg a 45 kg. Récords: julio, octubre.',
      );
    });

    it('reads a month by its name', () => {
      const { container } = render(<SessionLines points={points} today="2025-10-20" />);
      const chart = screen.getByRole('img');
      act(() => chart.focus());
      expect(container.querySelector('.recharts-tooltip-wrapper')).toHaveTextContent(/^junio1RM estimado50 kg/);
    });
  });
});

