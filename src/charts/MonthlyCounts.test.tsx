import { render, screen, within } from '@testing-library/react';
import { makeMonths } from '@/test/training';
import { MonthlyCounts } from './MonthlyCounts';

const draw = (counts: Parameters<typeof makeMonths>[0], animate = false) =>
  render(<MonthlyCounts months={makeMonths(counts)} animate={animate} />);
const bars = () => screen.queryAllByTestId('bar');
/** The bars of a row, from its first month to its last one. */
const barsOf = (row: string) => bars().filter((bar) => bar.dataset.row === row);
const height = (bar: Element) => Number(bar.getAttribute('height'));
const texts = () => [...document.querySelectorAll('svg text')].map((text) => text.textContent);

describe('MonthlyCounts', () => {
  it('uses one scale for the three rows', () => {
    draw([[12, 6, 3], [6, 12, 0], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]]);
    const [twelve, six] = barsOf('strength').map(height);
    const [cardioSix, cardioTwelve] = barsOf('cardio').map(height);
    expect(twelve).toBeGreaterThan(20);
    expect(twelve / six).toBeCloseTo(2);
    expect(cardioSix).toBeCloseTo(six);
    expect(cardioTwelve).toBeCloseTo(twelve);
    expect(height(barsOf('other')[0])).toBeCloseTo(twelve / 4);
  });

  it('puts each count over its bar and names the rows and the months', () => {
    draw([[5, 2, 0], [7, 4, 1], [6, 3, 0], [9, 1, 2], [11, 8, 0], [4, 2, 1]]);
    expect(texts()).toEqual(expect.arrayContaining(['ago', 'sep', 'oct', 'nov', 'dic', 'ene', 'Fuerza', 'Cardio', 'Otro', '11']));
    const count = screen.getByText('11');
    expect(Number(count.getAttribute('y'))).toBeLessThan(Number(barsOf('strength')[4].getAttribute('y')));
  });

  it('a month with 0 has its number and no bar', () => {
    draw([[5, 2, 1], [5, 2, 1], [5, 2, 1], [5, 2, 1], [5, 2, 1], [5, 2, 0]]);
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(barsOf('other')).toHaveLength(5);
  });

  it('with only zeros has no bars and divides nothing by zero', () => {
    const { container } = draw(Array(6).fill([0, 0, 0]));
    expect(screen.getAllByText('0')).toHaveLength(18);
    expect(bars()).toHaveLength(0);
    expect(container.innerHTML).not.toContain('NaN');
  });

  it('months without data are hatched and say so once, without a number', () => {
    draw([null, null, [5, 2, 1], [5, 2, 1], [5, 2, 1], [5, 2, 1]]);
    const [gap, ...others] = screen.getAllByTestId('gap');
    expect(others).toHaveLength(0);
    expect(Number(gap.getAttribute('x')) + Number(gap.getAttribute('width'))).toBeLessThan(Number(barsOf('strength')[0].getAttribute('x')));
    expect(texts().filter((text) => text === 'Sindatos')).toHaveLength(1);
    expect(texts()).not.toContain('0');
    expect(bars()).toHaveLength(12);
  });

  it('without months without data has no hatching', () => {
    draw(Array(6).fill([1, 1, 0]));
    expect(screen.queryByTestId('gap')).not.toBeInTheDocument();
    expect(texts()).not.toContain('Sindatos');
  });

  it('only the last month has the full color', () => {
    draw(Array(6).fill([3, 2, 1]));
    for (const row of ['strength', 'cardio', 'other']) {
      expect(barsOf(row).map((bar) => bar.classList.contains('fill-series'))).toEqual([false, false, false, false, false, true]);
    }
  });

  it('says every count to a screen reader', () => {
    draw([null, [7, 4, 1], [6, 3, 0], [9, 1, 2], [10, 5, 0], [4, 2, 1]]);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Entrenos por mes, de agosto de 2025 a enero de 2026. ' +
        'Fuerza: agosto sin datos, septiembre 7, octubre 6, noviembre 9, diciembre 10, enero 4. ' +
        'Cardio: agosto sin datos, septiembre 4, octubre 3, noviembre 1, diciembre 5, enero 2. ' +
        'Otro: agosto sin datos, septiembre 1, octubre 0, noviembre 2, diciembre 0, enero 1.',
    );
    expect(within(screen.getByRole('img')).queryByRole('button')).not.toBeInTheDocument();
  });

  it('the bars grow only when asked to', () => {
    const { unmount } = draw(Array(6).fill([3, 2, 1]), true);
    expect(bars().every((bar) => bar.classList.contains('motion-safe:animate-grow'))).toBe(true);
    unmount();
    draw(Array(6).fill([3, 2, 1]));
    expect(bars().some((bar) => bar.classList.contains('motion-safe:animate-grow'))).toBe(false);
  });
});
