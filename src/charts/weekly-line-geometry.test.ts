import { lineScale, placeLabel, type Label } from './weekly-line-geometry';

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
