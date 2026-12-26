import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { fallingDays, makeDays } from '@/test/body';
import { makeSeries } from '@/test/home';
import { CHARACTER } from './weekly-line-geometry';
import { WeeklyLine } from './WeeklyLine';

/** The width of the chart, which jsdom does not measure: null is the one of a 390 px phone. */
const size = vi.hoisted(() => ({ width: null as number | null }));
vi.mock('./use-size', () => ({
  useSize: (initial: { width: number; height: number }) => ({ ref: { current: null }, ...initial, width: size.width ?? initial.width }),
}));
afterEach(() => {
  size.width = null;
});

const falling = [81.7, 81.6, 81.5, 81.2, 81.3, 81, 80.9, 81, 80.6, 80.5, 80.6, 80.2, 80.1];
const rising = falling.map((value, week) => (week > 10 ? value + 2.4 : value));
const withoutWeeks = (...weeks: number[]) => falling.map((value, week) => (weeks.includes(week) ? null : value));

function draw(
  values: (number | null)[],
  { low = [], ...props }: Partial<ComponentProps<typeof WeeklyLine>> & { low?: number[] } = {},
) {
  const { container } = render(<WeeklyLine name="Peso" unit="kg" readings="pesajes" series={makeSeries(values, low)} {...props} />);
  return {
    container,
    description: screen.getByRole('img').getAttribute('aria-label'),
    pieces: container.querySelector('.recharts-line-curve')?.getAttribute('d')?.match(/M/g)?.length,
    hatched: container.querySelectorAll('.recharts-reference-area').length,
  };
}

/** Where a text of the chart is, with its real anchor and the width that the chart counts for its letters. */
function boxOf(text: Element) {
  const width = text.textContent!.length * CHARACTER;
  const x = Number(text.getAttribute('x'));
  const left = { start: x, middle: x - width / 2, end: x - width }[text.getAttribute('text-anchor') ?? 'start']!;
  return { left, right: left + width };
}

/** The sides of a hatched area. */
function hatchOf(area: Element) {
  const left = Number(area.getAttribute('x'));
  return { left, right: left + Number(area.getAttribute('width')) };
}

describe('WeeklyLine', () => {
  it('draws the weeks with their scale and names one of every four', () => {
    const { description, pieces, hatched } = draw(falling);
    expect(pieces).toBe(1);
    expect(hatched).toBe(0);
    for (const text of ['80', '81', '82', '20 oct', '17 nov', '15 dic', '12 ene']) expect(screen.getByText(text)).toBeInTheDocument();
    expect(description).toBe('Peso por semana, del 20 de octubre al 18 de enero. De 81.7 kg a 80.1 kg.');
  });

  it.each([
    ['4 weeks, every one', 4, ['20 oct', '27 oct', '3 nov', '10 nov']],
    ['5 weeks, every one', 5, ['20 oct', '27 oct', '3 nov', '10 nov', '17 nov']],
    ['6 weeks, without room for every one', 6, ['20 oct', '3 nov', '24 nov']],
    ['a year, four spread to its last week', 50, ['20 oct', '16 feb', '15 jun', '28 sep']],
    ['more than a year, with the year but the last', 62, ['oct 2025', 'mar 2026', 'ago 2026', '21 dic']],
    ['a short last stretch, without two dates together', 11, ['20 oct', '17 nov', '29 dic']],
  ])('names at most four dates, or every week: %s', (_, count, dates) => {
    const { container } = draw(Array.from({ length: count }, (_, week) => 81 - week / 100));
    const texts = [...container.querySelectorAll('text')].map((text) => text.textContent).filter((text) => /[a-z]/.test(text ?? ''));
    expect(texts).toEqual(dates);
  });

  it('two dates never touch, with the texts and the anchors that are drawn', () => {
    for (const width of [270, 300, 326, 370]) {
      for (const count of [5, 6, 9, 13, 27, 53, 54, 72, 140, 265]) {
        size.width = width;
        const { container } = draw(Array.from({ length: count }, (_, week) => 81 - week / 1000));
        const dates = [...container.querySelectorAll('text')].filter((text) => /[a-z]/.test(text.textContent!)).map(boxOf);
        expect(dates.length).toBeGreaterThanOrEqual(2);
        expect(dates.at(-1)!.right).toBeLessThanOrEqual(width);
        dates.slice(1).forEach(({ left }, i) => expect(left - dates[i].right, `${count} weeks in ${width} px`).toBeGreaterThanOrEqual(4));
        cleanup();
      }
    }
  });

  it('breaks the line at the weeks without data, hatches them and says their dates', () => {
    const { description, pieces, hatched } = draw(withoutWeeks(5, 6, 7, 8));
    expect(pieces).toBe(2);
    expect(hatched).toBe(1);
    expect(screen.getByText('Sin pesajes')).toBeInTheDocument();
    expect(description).toMatch(/Sin pesajes: 24 de noviembre al 21 de diciembre\.$/);
  });

  // The name takes 74.8 px. Three weeks take 75 px in a chart of 340, and 74 in one of 336.
  it.each([[340, 1], [336, 0]])('the name of a gap is written only if it fits in its hatch: in %d px, %d', (width, names) => {
    size.width = width;
    const { container, description, hatched } = draw(withoutWeeks(5, 6, 7));
    expect(hatched).toBe(1);
    expect(screen.queryAllByText('Sin pesajes')).toHaveLength(names);
    expect(description).toMatch(/Sin pesajes: 24 de noviembre al 14 de diciembre\.$/);
    act(() => screen.getByRole('img').focus());
    for (let week = 0; week < 5; week++) fireEvent.keyDown(screen.getByRole('img'), { key: 'ArrowRight' });
    expect(container.querySelector('.recharts-tooltip-wrapper')).toHaveTextContent('24 al 30 de noviembreSin pesajes');
  });

  it.each([
    ['at the start', [0, 1, 2]],
    ['in the middle', [5, 6, 7]],
    ['at the end', [10, 11, 12]],
  ])('the name of a gap %s is inside its hatch', (_, gap) => {
    size.width = 390;
    const { container } = draw(withoutWeeks(...gap));
    const name = boxOf(screen.getByText('Sin pesajes'));
    const hatch = hatchOf(container.querySelector('.recharts-reference-area path')!);
    expect(name.left).toBeGreaterThanOrEqual(hatch.left);
    expect(name.right).toBeLessThanOrEqual(hatch.right);
  });

  it('a week between two gaps has its dot', () => {
    const { hatched } = draw(withoutWeeks(5, 7));
    expect(hatched).toBe(2);
    expect(screen.getByTestId('alone')).toBeInTheDocument();
  });

  it('marks a week with few readings with a hollow dot, also the last one', () => {
    const { description } = draw(falling, { low: [9, 12] });
    expect(screen.getByTestId('low-confidence')).toHaveClass('fill-card', 'stroke-series');
    expect(screen.getByTestId('last')).toHaveClass('fill-card', 'stroke-series');
    expect(description).toMatch(/Semanas con menos de 3 pesajes: 22 al 28 de diciembre, 12 al 18 de enero\.$/);
  });

  it('draws the limit and the usual range', () => {
    const { container, description, hatched } = draw(falling, { limit: 82.25, band: { low: 80.6, high: 81.3 } });
    expect(screen.getByText('Límite 82.25 kg')).toBeInTheDocument();
    expect(screen.getByText('Donde sueles estar')).toBeInTheDocument();
    expect(container.querySelectorAll('.recharts-reference-line line[stroke-dasharray]')).toHaveLength(1);
    expect(hatched).toBe(1);
    expect(description).toMatch(/Límite: 82.25 kg\. Donde sueles estar: de 80.6 kg a 81.3 kg\.$/);
    expect(screen.queryByText(/arriba del límite/)).not.toBeInTheDocument();
  });

  it('"Donde sueles estar" is not written when the line crosses every place', () => {
    const { container, description } = draw(Array.from({ length: 13 }, (_, week) => (week % 2 ? 78 : 83)), { band: { low: 80, high: 81 } });
    expect(screen.queryByText('Donde sueles estar')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.recharts-reference-area')).toHaveLength(1);
    expect(description).toMatch(/Donde sueles estar: de 80.0 kg a 81.0 kg\.$/);
  });

  it('the limit is always written, also when the line crosses every place', () => {
    draw(Array.from({ length: 13 }, (_, week) => (week % 2 ? 78 : 83)), { limit: 80.5 });
    expect(screen.getByText('Límite 80.5 kg')).toBeInTheDocument();
  });

  it('without them says nothing about them', () => {
    const { container, description } = draw(falling, { limit: null, band: null });
    expect(container.querySelector('line[stroke-dasharray]')).not.toBeInTheDocument();
    expect(screen.queryByText(/Límite|Donde sueles estar/)).not.toBeInTheDocument();
    expect(description).not.toMatch(/ímite|sueles/);
  });

  // The line with its halo is 6 px thick.
  it.each([[80, 80], [80, 80.1]])('a usual range from %d to %d can be seen behind the line', (low, high) => {
    const { container } = draw(Array(13).fill(80), { band: { low, high } });
    expect(Number(container.querySelector('.recharts-reference-area path')?.getAttribute('height'))).toBeCloseTo(12);
  });

  it('says how far above the limit the last week is', () => {
    const { description } = draw(rising, { limit: 82 });
    expect(screen.getByText('0.5 kg arriba del límite')).toBeInTheDocument();
    expect(description).toMatch(/Límite: 82 kg, 0.5 kg arriba del límite/);
  });

  it('on the limit is not above it', () => {
    draw(Array(13).fill(82), { limit: 82 });
    expect(screen.queryByText(/arriba del límite/)).not.toBeInTheDocument();
  });

  it('writes a percentage with its own words', () => {
    const { description } = draw([21.4, 21.3, null, null, 20.8], { name: 'Grasa', unit: '%', readings: 'mediciones' });
    expect(screen.getByText('21 %')).toBeInTheDocument();
    expect(screen.getByText('Sin mediciones')).toBeInTheDocument();
    expect(description).toMatch(/De 21.4 % a 20.8 %\. Sin mediciones: 3 al 16 de noviembre\.$/);
  });

  it('reads a week with the keyboard', () => {
    const { container } = draw(withoutWeeks(1), { low: [2] });
    const chart = screen.getByRole('img');
    const label = () => container.querySelector('.recharts-tooltip-wrapper');
    act(() => chart.focus());
    expect(label()).toHaveTextContent('20 al 26 de octubre81.7 kg');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(label()).toHaveTextContent('27 de octubre al 2 de noviembreSin pesajes');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(label()).toHaveTextContent('3 al 9 de noviembre81.5 kgSemana con menos de 3 pesajes');
  });

  describe('by days', () => {
    const drawDays = (values: (number | null)[], props: Partial<ComponentProps<typeof WeeklyLine>> = {}) =>
      draw([], { series: makeDays(values), byDays: true, ...props });

    it('is the same connected line with the dot at its end, and says its days', () => {
      const { container, pieces, hatched, description } = drawDays(fallingDays(30));
      expect(pieces).toBe(1);
      expect(hatched).toBe(0);
      expect(container.querySelectorAll('circle')).toHaveLength(1);
      expect(screen.getByTestId('last')).toBeInTheDocument();
      for (const date of ['27 nov', '7 dic', '17 dic', '26 dic']) expect(screen.getByText(date)).toBeInTheDocument();
      expect(description).toBe('Peso por día, del 27 de noviembre al 26 de diciembre. De 81.5 kg a 80.1 kg.');
    });

    it('joins a gap of fewer than 7 days, without a hatch, and still says its days', () => {
      const { container, pieces, hatched, description } = drawDays(fallingDays(30, [5, 12, 13]));
      expect(pieces).toBe(1);
      expect(hatched).toBe(0);
      expect(container.querySelectorAll('circle')).toHaveLength(1);
      // One point for each day with data: the line has none in the days without it.
      expect(container.querySelector('.recharts-line-curve')!.getAttribute('d')!.match(/[ML]/g)).toHaveLength(27);
      expect(description).toMatch(/Sin pesajes: 2 de diciembre, 9 al 10 de diciembre\.$/);
      expect(screen.queryByText('Sin pesajes')).not.toBeInTheDocument();
    });

    it('with 4 days of every 7 is one line, without loose dots', () => {
      const { container, pieces, hatched } = drawDays(fallingDays(30, Array.from({ length: 30 }, (_, day) => day).filter((day) => [1, 3, 5].includes(day % 7))));
      expect(pieces).toBe(1);
      expect(hatched).toBe(0);
      expect(container.querySelectorAll('circle')).toHaveLength(1);
    });

    it.each([[6, 1, 0], [7, 2, 1]])('a gap of %d days leaves %d pieces and %d hatches', (length, lines, hatches) => {
      const { pieces, hatched } = drawDays(fallingDays(30, Array.from({ length }, (_, i) => 10 + i)));
      expect(pieces).toBe(lines);
      expect(hatched).toBe(hatches);
      expect(screen.queryAllByText('Sin pesajes')).toHaveLength(0);
    });

    it('a long gap has its name when it fits', () => {
      drawDays(fallingDays(30, [10, 11, 12, 13, 14, 15, 16, 17, 18]));
      expect(screen.getByText('Sin pesajes')).toBeInTheDocument();
    });

    it('does not reach the ends of the period without data there', () => {
      const { container, hatched } = drawDays(fallingDays(30, [0, 1, 28, 29]));
      const xs = [...container.querySelector('.recharts-line-curve')!.getAttribute('d')!.matchAll(/[ML]([\d.]+),/g)].map((match) => Number(match[1]));
      expect(xs).toHaveLength(26);
      expect(xs.at(-1)).toBeCloseTo(Number(screen.getByTestId('last').getAttribute('cx')));
      expect(xs.at(-1)).toBeLessThan(300);
      expect(hatched).toBe(0);
    });

    it('one weigh-in is one dot, and one between two long gaps too', () => {
      const { container, hatched } = drawDays([null, null, null, 80.1, null, null, null]);
      expect(container.querySelectorAll('circle')).toHaveLength(1);
      expect(hatched).toBe(0);
      cleanup();
      drawDays(fallingDays(30, Array.from({ length: 30 }, (_, day) => day).filter((day) => day > 4 && day < 25 && day !== 14)));
      expect(screen.getByTestId('alone')).toBeInTheDocument();
    });

    it('reads a day with the keyboard', () => {
      const { container } = drawDays(fallingDays(7, [1]));
      const chart = screen.getByRole('img');
      const label = () => container.querySelector('.recharts-tooltip-wrapper');
      act(() => chart.focus());
      expect(label()).toHaveTextContent(/^20 de diciembre81\.5 kg$/);
      fireEvent.keyDown(chart, { key: 'ArrowRight' });
      expect(label()).toHaveTextContent(/^21 de diciembreSin pesajes$/);
    });

    it('places the stages by day', () => {
      const { container } = drawDays(fallingDays(30, [10, 11, 12, 13, 14, 15, 16]), {
        stages: [{ id: 'a', name: 'A', kind: 'other', startsOn: '2026-12-07', endsOn: '2026-12-13' }],
      });
      // Day 10 of the period is the 7th, the first of the gap: its band goes where its hatch does, but the space at its sides.
      const hatch = hatchOf(container.querySelector('.recharts-reference-area path')!);
      const [left] = container.querySelector('[data-testid=stage] path')!.getAttribute('d')!.match(/ 0 0 1 [\d.]+/)!;
      expect(Number(left.split(' ').at(-1))).toBeCloseTo(hatch.left + 1);
    });

    it('a period of one day has its date once', () => {
      const { description } = drawDays([80.1]);
      expect(description).toBe('Peso por día, del 26 de diciembre. De 80.1 kg a 80.1 kg.');
      expect(screen.getByText('26 dic')).toBeInTheDocument();
    });
  });

  it('moves only when asked to, and only if motion is welcome', () => {
    const moving = (animate: boolean) =>
      draw(rising, { limit: 82, animate }).container.querySelectorAll('[class*="motion-safe:animate-"]').length;
    // What uncovers the line, the last dot and the text about the limit.
    expect(moving(true)).toBe(3);
    document.body.replaceChildren();
    expect(moving(false)).toBe(0);
  });

  describe('stages', () => {
    const stage = (name: string, startsOn: string, endsOn: string | null) => ({ id: name, name, kind: 'other' as const, startsOn, endsOn });
    const bands = (container: HTMLElement) => [...container.querySelectorAll<SVGElement>('[data-testid=stage]')];

    it('draws a band under the dates for each stage, with its name', () => {
      const { container, description } = draw(falling, {
        stages: [stage('Etapa A', '2025-09-01', '2025-11-30'), stage('Etapa B', '2025-12-08', null)],
      });
      expect(bands(container)).toHaveLength(2);
      expect(screen.getByText('Etapa A')).toBeInTheDocument();
      expect(screen.getByText('Etapa B')).toBeInTheDocument();
      expect(bands(container).map((band) => band.dataset.continues)).toEqual(['false', 'true']);
      expect(description).toContain('Etapas: Etapa A, del 1 de septiembre de 2025 al 30 de noviembre de 2025; Etapa B, desde el 8 de diciembre de 2025.');
    });

    it('the open one has a straight right side, and the cut one a straight left side', () => {
      const { container } = draw(falling, { stages: [stage('Etapa A', '2025-09-01', '2025-11-30'), stage('Etapa B', '2025-12-08', null)] });
      const [first, second] = bands(container).map((band) => band.querySelector('path')!.getAttribute('d')!);
      // A rounded corner is an arc: the cut side has none.
      expect(first.match(/A/g)).toHaveLength(2);
      expect(second.match(/A/g)).toHaveLength(2);
    });

    it('a stage without room gives its name to the card, which says it with its notes', () => {
      const onStagesNote = vi.fn();
      draw(falling, { stages: [stage('Etapa A', '2025-10-20', '2026-01-14'), stage('Etapa larga', '2026-01-17', null)], onStagesNote });
      expect(onStagesNote).toHaveBeenLastCalledWith('La última es Etapa larga.');
      expect(screen.queryByText('La última es Etapa larga.')).not.toBeInTheDocument();
    });

    it('when every name fits there is no note', () => {
      const onStagesNote = vi.fn();
      draw(falling, { stages: [stage('Etapa A', '2025-09-01', null)], onStagesNote });
      expect(onStagesNote).toHaveBeenLastCalledWith(null);
    });

    it('a chart without stages can keep their row when side by side, so its dates line up with the other', () => {
      const { container } = draw(falling, { stages: [], stageRow: 'side-by-side' });
      expect(container.firstElementChild).toHaveClass('h-55.5', 'xl:h-63');
    });

    it('without stages has no room for them and no sentence', () => {
      const { container, description } = draw(falling, { stages: [] });
      expect(bands(container)).toHaveLength(0);
      expect(container.firstElementChild).toHaveClass('h-55.5');
      expect(description).not.toContain('Etapas');
      expect(screen.queryByText(/La última es/)).not.toBeInTheDocument();
    });

    it('with stages the chart is taller, so the bands fit under the dates', () => {
      const { container } = draw(falling, { stages: [stage('Etapa A', '2025-09-01', null)] });
      expect(container.firstElementChild).toHaveClass('h-63');
    });
  });
});
