import { render, screen } from '@testing-library/react';
import { IndicatorCard } from './IndicatorCard';

const mark = () => screen.getByTestId('goal-mark');

describe('IndicatorCard', () => {
  it('shows the figure and what it is compared with', () => {
    render(<IndicatorCard label="Grasa" value="20.0 %" detail="0.3 más en 4 semanas" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Grasa' })).toBeInTheDocument();
    expect(screen.getByText('20.0 %')).toBeInTheDocument();
    expect(screen.getByText('0.3 más en 4 semanas')).toBeInTheDocument();
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
  });

  it('without a value says only that there is no data', () => {
    render(<IndicatorCard label="Sueño" value={null} detail="Promedio de 14 días, meta 8 h" goalRatio={null} />);
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
    expect(screen.queryByText(/Promedio/)).not.toBeInTheDocument();
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
  });

  it('fills the meter up to the part of the goal reached', () => {
    render(<IndicatorCard label="Sueño" value="6 h" detail="" goalRatio={0.75} />);
    const meter = screen.getByRole('meter', { name: 'Sueño contra la meta' });
    expect(meter).toHaveAttribute('aria-valuenow', '75');
    expect(meter).toHaveAttribute('aria-valuetext', '75 % de la meta');
    expect(meter.firstElementChild).toHaveStyle({ width: '75%' });
  });

  it('above the goal fills the meter, keeps the mark and says the real percentage', () => {
    render(<IndicatorCard label="Pasos" value="12,500" detail="" goalRatio={1.25} />);
    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuenow', '100');
    expect(meter).toHaveAttribute('aria-valuetext', '125 % de la meta');
    expect(meter.firstElementChild).toHaveStyle({ width: '100%' });
    expect(mark()).toBeInTheDocument();
  });
});
