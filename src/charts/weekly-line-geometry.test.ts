import { CHARACTER, findPlace, footHeight, lineGaps, lineScale, namedWeeks, placeLabel, type Label } from './weekly-line-geometry';

describe('namedWeeks', () => {
  /** What a chart draws: the first date starts at its week, the last one ends at its own, and the others are centered. */
  function drawnBoxes(weeks: number[], count: number, weekWidth: number, longestDate: number) {
    const width = longestDate * CHARACTER;
    return weeks.map((week) => {
      const left = week * weekWidth - (week === 0 ? 0 : week === count - 1 ? width : width / 2);
      return { left, right: left + width };
    });
  }

  it('names at most four weeks, spread to the last one', () => {
    expect(namedWeeks(13, 24, 6)).toEqual([0, 4, 8, 12]);
    expect(namedWeeks(50, 6, 6)).toEqual([0, 17, 34, 49]);
  });

  it('names fewer when four do not fit, as a year with its months at 320 px', () => {
    expect(namedWeeks(72, 4, 8)).toEqual([0, 24, 48, 71]);
    expect(namedWeeks(72, 3, 8)).toEqual([0, 36, 71]);
  });

  it('names every week when each one has room for its date, as the five of 7 d', () => {
    expect(namedWeeks(5, 68, 6)).toEqual([0, 1, 2, 3, 4]);
    expect(namedWeeks(5, 67, 6)).toEqual([0, 2, 4]);
  });

  it('a single week has its date', () => {
    expect(namedWeeks(1, 300, 6)).toEqual([0]);
  });

  it('two dates never touch', () => {
    for (let count = 5; count <= 265; count++) {
      for (let plot = 230; plot <= 330; plot += 5) {
        for (const longestDate of [6, 8]) {
          const weekWidth = plot / (count - 1);
          const weeks = namedWeeks(count, weekWidth, longestDate);
          const at = `${count} weeks in ${plot} px, dates of ${longestDate}`;
          expect(weeks[0], at).toBe(0);
          expect(weeks.at(-1), at).toBe(count - 1);
          if (weeks.length !== count) expect(weeks.length, at).toBeLessThanOrEqual(4);
          const boxes = drawnBoxes(weeks, count, weekWidth, longestDate);
          boxes.slice(1).forEach(({ left }, i) => expect(left - boxes[i].right, at).toBeGreaterThanOrEqual(4));
        }
      }
    }
  });
});

describe('lineScale', () => {
  it('has round lines around the data and does not start at 0', () => {
    expect(lineScale([81.7, 80.6, 80.1], null).lines).toEqual([80, 81, 82]);
    expect(lineScale([80, 92], null).lines).toEqual([80, 90]);
  });

  it.each([[[0, 0]], [[1, 60]], [[2, 5]]])('with %o never goes under 0', (values) => {
    const { bottom, top, lines } = lineScale(values, null);
    expect(bottom).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThan(Math.max(...values));
    expect(Math.min(...lines)).toBeGreaterThan(0);
  });

  it('has round lines for a wide range too', () => {
    expect(lineScale([60, 230], null).lines).toEqual([100, 200, 300]);
  });

  it('leaves out the line that is too close to the limit', () => {
    expect(lineScale([80.9, 81.2, 82.6], 82).lines).toEqual([81, 83]);
    expect(lineScale([80.9, 81.2, 82.6], 81.9).lines).toEqual([81, 83]);
  });

  it.each([
    ['equal values', [80, 80, 80]],
    ['a range of 0.4', [80, 80.4]],
  ])('with %s keeps the room of one unit, with the data in the middle', (_, values) => {
    const { bottom, top } = lineScale(values, null);
    const unit = lineScale([values[0] - 0.4, values[0] + 0.6], null);
    expect(top - bottom).toBeCloseTo(unit.top - unit.bottom);
    expect(Math.min(...values)).toBeGreaterThan(bottom);
    expect(Math.max(...values)).toBeLessThan(top);
  });

  it.each([['above', 95], ['below', 70]])('always includes a limit %s the data', (_, limit) => {
    const { bottom, top } = lineScale([80, 81], limit);
    expect(limit).toBeGreaterThan(bottom);
    expect(limit).toBeLessThan(top);
  });

  it('has from 1 to 3 lines, away from the limit and inside the plot, for any data', () => {
    for (let range = 0; range <= 12; range += 0.3) {
      for (let lowest = 78; lowest <= 90; lowest += 0.3) {
        const limit = 85;
        const { bottom, top, lines } = lineScale([lowest, lowest + range], limit);
        expect(lines.length).toBeGreaterThanOrEqual(1);
        expect(lines.length).toBeLessThanOrEqual(3);
        for (const line of lines) {
          expect(line).toBeGreaterThan(bottom);
          expect(line).toBeLessThan(top);
          expect(Math.abs(line - limit) / (top - bottom)).toBeGreaterThanOrEqual(1 / 8);
        }
      }
    }
  });
});

describe('lineGaps', () => {
  const daily = (missing: number[], count = 30) => Array.from({ length: count }, (_, day) => (missing.includes(day) ? null : 80));

  it('by days joins the gaps of fewer than 7 days, and leaves the longer ones open', () => {
    const { open, joined } = lineGaps(daily([3, 5, 6, 10, 11, 12, 13, 14, 15, 16]), true);
    expect([...joined]).toEqual([3, 5, 6]);
    expect(open.map(({ from, to }) => [from, to])).toEqual([[10, 16]]);
  });

  it('by days has nothing to join at the ends', () => {
    expect(lineGaps(daily([0, 1, 29]), true)).toEqual({ open: [], joined: new Set() });
    expect(lineGaps(daily([0, 1, 2, 3, 4, 5, 6]), true).open).toHaveLength(1);
  });

  it('by weeks every gap is open', () => {
    const { open, joined } = lineGaps(daily([3, 5, 6]), false);
    expect(open).toHaveLength(2);
    expect(joined.size).toBe(0);
  });
});

describe('placeLabel', () => {
  const left: Label = { x: 0, y: 20, textAnchor: 'start' };
  const right: Label = { x: 300, y: 20, textAnchor: 'end' };

  it('takes the first place when nothing is there', () => {
    expect(placeLabel('Límite', [left, right], [{ x: 150, y: 20 }])).toEqual(left);
  });

  it('takes the next one when the line passes through the first', () => {
    expect(placeLabel('Límite', [left, right], [{ x: 0, y: 5 }, { x: 40, y: 30 }])).toEqual(right);
  });

  it('sees a line that crosses the text between two weeks', () => {
    expect(placeLabel('Límite', [left, right], [{ x: -200, y: 16 }, { x: 250, y: 16 }])).toEqual(right);
  });

  it('a gap is not a line', () => {
    expect(placeLabel('Límite', [left, right], [{ x: -200, y: 16 }, null, { x: 250, y: 16 }])).toEqual(left);
  });

  it('keeps the first place when all are taken', () => {
    expect(placeLabel('Límite', [left], [{ x: 10, y: 16 }])).toEqual(left);
  });
});

describe('findPlace', () => {
  const place: Label = { x: 0, y: 20, textAnchor: 'start' };

  it('is the first free place', () => {
    expect(findPlace('Límite', [place], [{ x: 150, y: 20 }])).toEqual(place);
  });

  it('without a free place is null', () => {
    expect(findPlace('Límite', [place], [{ x: 10, y: 16 }])).toBeNull();
  });
});

describe('footHeight', () => {
  it('has the row of the stages when there are stages', () => {
    expect(footHeight({ stages: true, keepRow: false, height: 252 })).toBe(52);
  });

  it('keeps the empty row only when the chart was made taller for it', () => {
    expect(footHeight({ stages: false, keepRow: true, height: 252 })).toBe(52);
    expect(footHeight({ stages: false, keepRow: true, height: 222 })).toBe(22);
  });

  it('without stages and without the row is the room of the dates', () => {
    expect(footHeight({ stages: false, keepRow: false, height: 252 })).toBe(22);
  });
});
