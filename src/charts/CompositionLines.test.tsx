import { render, screen } from '@testing-library/react';
import { composition, makeBody } from '../test/body';
import { CompositionLines } from './CompositionLines';

const stages = [{ id: 'a', name: 'Etapa A', kind: 'deficit' as const, startsOn: '2025-09-01', endsOn: null }];
const { fatMass, muscleMass } = composition;
/** Muscle mass only in the last five of the 13 weeks. */
const partial = makeBody({ muscleMass: [...Array<null>(8).fill(null), 38.6, 38.7, 38.8, 38.8, 38.9] }).composition.muscleMass;
const draw = (props: Partial<Parameters<typeof CompositionLines>[0]> = {}) =>
  render(<CompositionLines fatMass={fatMass} muscleMass={muscleMass} stages={[]} animate={false} {...props} />);
const chart = (name: string) => screen.getByRole('img', { name: new RegExp(`^${name}`) });
const block = (name: string) => screen.getByRole('heading', { level: 3, name }).parentElement!;

describe('CompositionLines', () => {
  it('draws one chart for each mass, named for a screen reader, on the same dates', () => {
    draw();
    expect(chart('Masa grasa por semana')).toHaveAccessibleName(/De 17\.2 kg a 16\.1 kg/);
    expect(chart('Masa muscular por semana')).toHaveAccessibleName(/De 38\.2 kg a 38\.9 kg/);
    const dates = (name: string) => [...block(name).querySelectorAll('text')].map((text) => text.textContent).filter((text) => /[a-z]{3}$/.test(text!));
    expect(dates('Masa grasa').length).toBeGreaterThan(1);
    expect(dates('Masa muscular')).toEqual(dates('Masa grasa'));
  });

  it('draws the stages under the muscle chart only', () => {
    draw({ stages });
    expect(block('Masa grasa').querySelectorAll('[data-testid=stage]')).toHaveLength(0);
    expect(block('Masa muscular').querySelectorAll('[data-testid=stage]')).toHaveLength(1);
  });

  it('hatches the muscle chart "Sin báscula" before the scale starts, and fat mass is whole', () => {
    draw({ muscleMass: partial });
    expect(block('Masa muscular')).toHaveTextContent('Sin báscula');
    expect(chart('Masa muscular')).toHaveAccessibleName(/Sin báscula: 20 de octubre al 14 de diciembre/);
    expect(chart('Masa grasa')).not.toHaveAccessibleName(/Sin /);
    expect(block('Masa grasa')).not.toHaveTextContent('Sin ');
  });

  it('a mass without any week of data says so in words, without a chart', () => {
    const none = makeBody({ muscleMass: Array<null>(13).fill(null) }).composition.muscleMass;
    draw({ muscleMass: none });
    expect(block('Masa muscular')).toHaveTextContent('Sin báscula en este periodo');
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('a period without a complete week says so for both', () => {
    draw({ fatMass: { ...fatMass, series: null }, muscleMass: { ...muscleMass, series: null } });
    expect(screen.getAllByText('Aún no hay una semana completa en este periodo')).toHaveLength(2);
  });

  it('moves only when it is told to', () => {
    const { container, unmount } = draw();
    expect(container.querySelector('[class*="motion-safe:"]')).toBeNull();
    unmount();
    expect(draw({ animate: true }).container.querySelector('[class*="motion-safe:"]')).not.toBeNull();
  });
});
