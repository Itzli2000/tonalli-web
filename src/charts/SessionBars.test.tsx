import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeProgress } from '@/test/exercise';
import { SessionBars } from './SessionBars';
import { CHARACTER } from './weekly-line-geometry';

function draw(volume: (number | null)[], { every = 7, animate = false } = {}) {
  const { points } = makeProgress({ oneRepMax: volume.map(() => 50), volume, recordsAt: [], every });
  const { container } = render(<SessionBars points={points} today="2025-12-31" animate={animate} />);
  const bars = [...container.querySelectorAll('[data-testid=bar]')].map((bar) => {
    const [x, width, height] = ['x', 'width', 'height'].map((name) => Number(bar.getAttribute(name)));
    return { x, end: x + width, width, height, classes: bar.classList };
  });
  return { container, bars, label: () => container.querySelector('.recharts-tooltip-wrapper') };
}
const rising = (count: number) => Array.from({ length: count }, (_, i) => 1000 + i * 10);

describe('SessionBars', () => {
  // 326 px is the chart of a 390 px phone.
  it.each([[1, 7], [2, 7], [12, 7], [40, 2]])('%d sessions fit in a phone without touching', (count, every) => {
    const { bars } = draw(rising(count), { every });
    expect(bars).toHaveLength(count);
    bars.slice(1).forEach(({ x }, i) => expect(x - bars[i].end).toBeGreaterThan(1));
    expect(Math.min(...bars.map(({ width }) => width))).toBeGreaterThan(3);
    expect(bars.at(-1)!.end).toBeLessThanOrEqual(326);
  });

  it('one session is a narrow bar in the middle, with its day under it', () => {
    const { bars } = draw([780]);
    expect(bars[0].width).toBeLessThanOrEqual(28);
    const middle = (bars[0].x + bars[0].end) / 2;
    expect(Number(screen.getByText('20 oct').getAttribute('x'))).toBeCloseTo(middle);
  });

  it('the scale has its own column and starts at 0', () => {
    const { bars } = draw([1000, 2000, ...rising(10)]);
    expect(bars[1].height).toBeCloseTo(bars[0].height * 2);
    for (const text of ['1,000 kg', '2,000 kg']) {
      expect(Number(screen.getByText(text).getAttribute('x')) + text.length * CHARACTER).toBeLessThan(bars[0].x);
    }
  });

  it('only the last bar has the full color', () => {
    const { bars } = draw([900, 1500, 1200]);
    expect(bars.map(({ classes }) => classes.contains('fill-series'))).toEqual([false, false, true]);
  });

  it('a session without tonnage keeps its place, without a bar', () => {
    const { bars } = draw([900, null, 1200, null]);
    expect(bars).toHaveLength(2);
    expect(bars[1].x - bars[0].x).toBeGreaterThan(2 * bars[0].width);
    // The last one that has it is the figure of the card.
    expect(bars[1].classes).toContain('fill-series');
  });

  it('describes itself in words', () => {
    draw([900, null, 1200.5]);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Tonelaje de 3 sesiones, del 20 de octubre al 3 de noviembre. De 900 kg a 1,200.5 kg, el último 1,200.5 kg.',
    );
  });

  it('reads a session with the keyboard', () => {
    const { label } = draw([900, null]);
    const chart = screen.getByRole('img');
    act(() => chart.focus());
    expect(label()).toHaveTextContent('20 de octubreTonelaje900 kg');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(label()).toHaveTextContent('27 de octubreTonelajeSin datos');
  });

  it('moves only when asked to, and only if motion is welcome', () => {
    const moving = (animate: boolean) =>
      draw(rising(3), { animate }).container.querySelectorAll('[class*="motion-safe:animate-"]').length;
    expect(moving(true)).toBe(3);
    document.body.replaceChildren();
    expect(moving(false)).toBe(0);
  });
});
