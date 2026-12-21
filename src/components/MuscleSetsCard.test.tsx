import { render, screen } from '@testing-library/react';
import { makeTraining } from '@/test/training';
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

  it('with only zeros leaves the bars empty', () => {
    show({ groups: [['legs', 0], ['back', 0]] });
    expect(screen.getAllByRole('progressbar').map((bar) => bar.getAttribute('aria-valuenow'))).toEqual(['0', '0']);
  });

  it('without sets of Hevy says so', () => {
    show({ groups: null });
    expect(screen.getByRole('heading', { level: 2, name: 'Series por semana' })).toBeInTheDocument();
    expect(screen.getByText('Sin series de Hevy en estas semanas')).toBeInTheDocument();
    expect(screen.queryByText(/Promedio|Una serie cuenta/)).not.toBeInTheDocument();
  });
});
