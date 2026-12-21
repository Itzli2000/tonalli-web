import { render, screen, within } from '@testing-library/react';
import { makeMonths, type Counts } from '@/test/training';
import { MonthlyCounts, monthName, namesAbove } from './MonthlyCounts';

const draw = (counts: Parameters<typeof makeMonths>[0], animate = false, last?: string) =>
  render(<MonthlyCounts months={makeMonths(counts, last)} animate={animate} />);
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

describe('MonthlyCounts, by number of months', () => {
  const xOf = (element: Element) => Number(element.getAttribute('x'));
  const yOf = (element: Element) => Number(element.getAttribute('y'));
  const name = (text: string) => [...document.querySelectorAll('svg text')].find((element) => element.textContent === text)!;

  it('with one month draws one bar per row, no wider than the others', () => {
    const { container } = draw([[4, 2, 1]]);
    expect(barsOf('strength')).toHaveLength(1);
    expect(Number(barsOf('strength')[0].getAttribute('width'))).toBeLessThanOrEqual(36);
    expect(texts()).toContain('ene');
    expect(container.innerHTML).not.toContain('NaN');
  });

  it('with six months on a phone keeps the names on the left of their rows', () => {
    draw(Array(6).fill([3, 2, 1]));
    expect(xOf(barsOf('strength')[0])).toBeGreaterThan(64);
    expect(yOf(name('Fuerza'))).toBeGreaterThan(yOf(barsOf('strength')[0]));
  });

  it('with twelve months on a phone puts each name above its row, so the months fit', () => {
    draw(Array(12).fill([3, 2, 1]));
    expect(barsOf('strength')).toHaveLength(12);
    expect(xOf(barsOf('strength')[0])).toBeLessThan(20);
    for (const [row, text] of [['strength', 'Fuerza'], ['cardio', 'Cardio'], ['other', 'Otro']] as const) {
      expect(yOf(name(text))).toBeLessThan(yOf(barsOf(row)[0]) - 14);
    }
    expect(yOf(name('Cardio'))).toBeGreaterThan(yOf(barsOf('strength')[0]));
  });

  it('puts the names above only when a month on their right would be narrower than 28 px', () => {
    expect(namesAbove(326, 6)).toBe(false);
    expect(namesAbove(326, 12)).toBe(true);
    // A card of two columns at 1280 px, as B5.
    expect(namesAbove(440, 12)).toBe(false);
    expect(namesAbove(390, 12)).toBe(true);
  });

  it('months of two years have the year over the first month and over January', () => {
    draw(Array(12).fill([3, 2, 1]), false, '2026-06');
    expect(texts()).toEqual(expect.arrayContaining(['2025', '2026']));
    expect(xOf(name('2026'))).toBeGreaterThan(xOf(name('2025')));
    expect(texts().filter((text) => /^\d{4}$/.test(text!))).toHaveLength(2);
  });

  it('months of one year have no year over them', () => {
    draw(Array(12).fill([3, 2, 1]), false, '2026-12');
    expect(texts().filter((text) => /^\d{4}$/.test(text!))).toHaveLength(0);
  });

  it('on a phone of 320 px, twelve months name one in two, always the last one', () => {
    const months = makeMonths(Array<Counts>(12).fill([3, 2, 1]), '2026-12').map(({ month }) => month);
    const names = (step: number) => months.map((month, i) => monthName(month, i, 11, step)).filter(Boolean);
    expect(names(21)).toEqual(['feb', 'abr', 'jun', 'ago', 'oct', 'dic']);
    expect(names(26)).toHaveLength(12);
  });
});
