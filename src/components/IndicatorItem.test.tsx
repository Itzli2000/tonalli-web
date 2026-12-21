import { render, screen } from '@testing-library/react';
import { IndicatorItem } from './IndicatorItem';

const meter = () => screen.getByRole('progressbar', { name: 'Sueño contra la meta' });
const fill = () => meter().firstElementChild;

describe('IndicatorItem', () => {
  it('shows the figure, its unit and what it is compared with', () => {
    render(<IndicatorItem label="Grasa" value="20.0" unit="%" detail="0.3 más en 4 semanas" />);
    const row = screen.getByRole('listitem');
    expect(row).toHaveTextContent('Grasa');
    expect(row).toHaveTextContent('20.0 %');
    expect(row).toHaveTextContent('0.3 más en 4 semanas');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('without a value says only that there is no data', () => {
    render(<IndicatorItem label="Sueño" value={null} detail="Promedio de 14 días, meta 8 h" goalRatio={null} />);
    expect(screen.getByText('Sin datos')).toHaveClass('text-muted-foreground');
    expect(screen.queryByText(/Promedio/)).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('fills the meter up to the part of the goal reached, and says it', () => {
    render(<IndicatorItem label="Sueño" value="6 h" detail="" goalRatio={0.75} />);
    expect(meter()).toHaveAttribute('aria-valuenow', '75');
    expect(meter()).toHaveAttribute('aria-valuetext', '75 % de la meta');
    expect(fill()).toHaveStyle({ transform: 'translateX(-25%)' });
  });

  it('above the goal the meter is full and its text says the real percentage', () => {
    render(<IndicatorItem label="Sueño" value="10 h" detail="" goalRatio={1.25} />);
    expect(meter()).toHaveAttribute('aria-valuenow', '100');
    expect(meter()).toHaveAttribute('aria-valuetext', '125 % de la meta');
    expect(fill()).toHaveStyle({ transform: 'translateX(-0%)' });
  });

  it('with zero the meter is empty, not missing', () => {
    render(<IndicatorItem label="Sueño" value="0 h" detail="" goalRatio={0} />);
    expect(meter()).toHaveAttribute('aria-valuenow', '0');
  });
});
