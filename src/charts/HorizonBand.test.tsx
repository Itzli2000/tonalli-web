import { render, screen, within } from '@testing-library/react';
import { HorizonBand } from './HorizonBand';

function draw(marginKg: number) {
  const { container } = render(<HorizonBand marginKg={marginKg} limitKg={82} />);
  const y = (id: string) => Number(container.querySelector(`[data-testid="${id}"]`)?.getAttribute('cy'));
  return { label: within(container).getByRole('img').getAttribute('aria-label'), limit: y('limit-dot'), peak: y('peak-dot') };
}

describe('HorizonBand', () => {
  it('draws the weight below the limit and says the margin', () => {
    const { label, limit, peak } = draw(1.7);
    expect(label).toBe('Horizonte: tu peso está 1.7 kg debajo del límite de 82 kg');
    expect(screen.getByText('Límite 82 kg')).toBeInTheDocument();
    expect(screen.getByTestId('margin')).toHaveTextContent('1.7 kg de margen');
    expect(peak).toBeGreaterThan(limit);
  });

  it('draws the distance in proportion to the margin', () => {
    const one = draw(1);
    const two = draw(2);
    expect(two.peak - two.limit).toBeCloseTo(2 * (one.peak - one.limit));
  });

  it('above the limit the curve passes the line', () => {
    const { label, limit, peak } = draw(-0.5);
    expect(label).toBe('Horizonte: tu peso está 0.5 kg arriba del límite de 82 kg');
    expect(screen.getByTestId('margin')).toHaveTextContent('0.5 kg arriba');
    expect(peak).toBeLessThan(limit);
  });

  it('on the limit both points meet', () => {
    const { label, limit, peak } = draw(0);
    expect(label).toBe('Horizonte: tu peso está en el límite de 82 kg');
    expect(screen.getByTestId('margin')).toHaveTextContent('En el límite');
    expect(peak).toBe(limit);
  });

  it.each([30, -30])('a margin of %s kg stays inside the drawing', (margin) => {
    const { limit, peak } = draw(margin);
    for (const y of [limit, peak]) {
      expect(y).toBeGreaterThanOrEqual(20);
      expect(y).toBeLessThanOrEqual(108);
    }
  });
});
