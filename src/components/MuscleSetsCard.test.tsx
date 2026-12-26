import { render, screen } from '@testing-library/react';
import { compared, makeTraining } from '@/test/training';
import { MuscleSetsCard } from './MuscleSetsCard';

const show = (options: Parameters<typeof makeTraining>[0], animate = false) =>
  render(<MuscleSetsCard muscles={makeTraining(options).muscles} animate={animate} />);

describe('MuscleSetsCard', () => {
  it('the full bar is the group with most sets', () => {
    show({ groups: [['back', 12], ['legs', 9], ['core', 1.5]] });
    const values = screen.getAllByRole('progressbar').map((bar) => bar.getAttribute('aria-valuenow'));
    expect(values).toEqual(['100', '75', '12.5']);
  });

  it('names each group and says its figure, in the order of the API', () => {
    show({});
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Espalda12', 'Pierna9', 'Pecho7.5', 'Hombro6', 'Brazo4.5', 'Core1.5',
    ]);
    expect(screen.getByRole('progressbar', { name: 'Pecho' })).toHaveAttribute('aria-valuetext', '7.5 series por semana');
  });

  it('shows Otro only when it comes', () => {
    show({});
    expect(screen.queryByText('Otro')).not.toBeInTheDocument();
    document.body.replaceChildren();
    show({ groups: [['legs', 9], ['other', 0.5]] });
    expect(screen.getByText('Otro')).toBeInTheDocument();
  });

  it.each([
    [13, 'Promedio de 13 semanas, por grupo muscular'],
    [1, 'Promedio de 1 semana, por grupo muscular'],
  ])('says how many weeks the average has: %s', (weeks, text) => {
    show({ weeks });
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('with one group above zero still draws every bar', () => {
    show({ groups: [['legs', 0], ['back', 0.2]] });
    expect(screen.getAllByRole('progressbar').map((bar) => bar.getAttribute('aria-valuenow'))).toEqual(['0', '100']);
  });

  it('with weeks but no sets in any group says so, in place of the bars', () => {
    show({ weeks: 3, groups: [['legs', 0], ['back', 0], ['core', 0]] });
    expect(screen.getByText('Sin series de Hevy en estas semanas')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/Promedio|Una serie cuenta/)).not.toBeInTheDocument();
  });

  it.each(['average', 'first_last'] as const)('with no sets in any group still shows the comparison: %s', (kind) => {
    const training = compared(makeTraining({ weeks: 3, groups: [['legs', 0], ['back', 0]] }), kind, undefined, [['all', 12, 0], ['legs', 6, 0], ['back', 6, 0]]);
    const { comparison, setsComparison } = training;
    render(<MuscleSetsCard muscles={training.muscles} comparison={{ kind: comparison!.kind, asOf: '2026-01-11', sets: setsComparison! }} />);
    expect(screen.getByText('Sin series de Hevy en estas semanas')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Series por semana, antes y ahora' })).toBeInTheDocument();
    expect(screen.getByText(/Por eso los grupos suman más que Todas/)).toBeInTheDocument();
    expect(screen.queryByText(/Las barras/)).not.toBeInTheDocument();
  });

  it.each([
    [30, 'Promedio de 30 días, por grupo muscular'],
    [7, 'Total de 7 días, por grupo muscular'],
    [1, 'Promedio de 1 día, por grupo muscular'],
  ])('by days says how many it divides by, and 7 are a total: %s', (days, text) => {
    render(<MuscleSetsCard byDays muscles={{ ...makeTraining().muscles!, weeks: 0, days }} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('by days, without sets, does not name the weeks', () => {
    render(<MuscleSetsCard byDays muscles={null} />);
    expect(screen.getByText('Sin series de Hevy en estos días')).toBeInTheDocument();
  });

  it('without sets of Hevy says so', () => {
    show({ groups: null });
    expect(screen.getByRole('heading', { level: 2, name: 'Series por semana' })).toBeInTheDocument();
    expect(screen.getByText('Sin series de Hevy en estas semanas')).toBeInTheDocument();
    expect(screen.queryByText(/Promedio|Una serie cuenta/)).not.toBeInTheDocument();
  });
});
