import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Body } from '@/api/body';
import { compared, composition, fallingDays, makeBody, makeBodyByDays, notCompared } from '../test/body';
import { CompositionCard } from './CompositionCard';

type Composition = Body['composition'];
type Change = Composition['fatMass']['change'];

const draw = (props: Partial<Parameters<typeof CompositionCard>[0]> = {}, address = '/cuerpo') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <CompositionCard composition={composition} stages={[]} comparisonKind={null} asOf="2026-01-18" uploaded muscleMassSince="2025-06-02" animate={false} {...props} />
    </MemoryRouter>,
  );
const headline = (name: string) => screen.getByText(name, { selector: 'dt' }).parentElement!;
const withChange = (fat: Change, muscle: Change): Composition => ({
  fatMass: { ...composition.fatMass, change: fat },
  muscleMass: { ...composition.muscleMass, change: muscle },
});
const withComparison = (fat: Composition['fatMass']['comparison'], muscle: Composition['fatMass']['comparison']): Composition => ({
  fatMass: { ...composition.fatMass, comparison: fat },
  muscleMass: { ...composition.muscleMass, comparison: muscle },
});
const rows = () => within(screen.getByRole('table', { name: 'Composición' })).getAllByRole('row').slice(1).map((row) => row.textContent!.replaceAll('\u00a0', ' '));

describe('CompositionCard', () => {
  it('has its title and description, and the change of each mass in words', () => {
    draw();
    expect(screen.getByRole('heading', { level: 2, name: 'Composición' })).toBeInTheDocument();
    expect(screen.getByText('Masa grasa y masa muscular, en kg')).toBeInTheDocument();
    expect(headline('Masa grasa')).toHaveTextContent('Masa grasa1.1 kg menosEn 12 semanasAhora 16.1 kg');
    expect(headline('Masa muscular')).toHaveTextContent('Masa muscular0.7 kg másEn 12 semanasAhora 38.9 kg');
  });

  it('says "Igual" without a change', () => {
    draw({ composition: withChange({ delta: 0, weeks: 1 }, null) });
    expect(headline('Masa grasa')).toHaveTextContent('IgualEn 1 semanaAhora 16.1 kg');
  });

  it('with one week of data has its value as the headline, and says why there is no change', () => {
    draw({ composition: withChange(null, null) });
    expect(headline('Masa grasa')).toHaveTextContent(/^Masa grasa16\.1 kgUna sola semana con datos en este periodo$/);
    expect(headline('Masa muscular')).toHaveTextContent(/^Masa muscular38\.9 kgUna sola semana con datos en este periodo$/);
    expect(screen.queryByText('Sin datos')).not.toBeInTheDocument();
  });

  it('says where each mass comes from, and names the stages only with them', () => {
    draw();
    expect(screen.getByText('La masa grasa sale de tu peso y tu grasa en Salud; la muscular, del CSV de tu báscula.')).toBeInTheDocument();
    expect(screen.queryByText(/etapas/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tu CSV empieza/)).not.toBeInTheDocument();
    expect(screen.queryByText(/menos de 3/)).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('with stages says they are below, and names the last one when its band has no room', () => {
    draw({ stages: [{ id: 'a', name: 'Etapa larga', kind: 'other', startsOn: '2026-01-17', endsOn: null }] });
    expect(screen.getByText('Abajo, tus etapas. La última es Etapa larga.')).toBeInTheDocument();
  });

  it('explains the hollow dot when there is one', () => {
    const { series } = composition.muscleMass;
    const points = series!.points.map((point, week) => ({ ...point, lowConfidence: week === 4 }));
    draw({ composition: { ...composition, muscleMass: { ...composition.muscleMass, series: { ...series!, points } } } });
    expect(screen.getByText('Semana con menos de 3 pesajes.')).toBeInTheDocument();
  });

  /** Muscle mass only in the last five of the 13 weeks, which start on 2025-10-20. */
  const partial = makeBody({ muscleMass: [...Array<null>(8).fill(null), 38.6, 38.7, 38.8, 38.8, 38.9] }).composition;
  const NOTE = /Tu CSV empieza/;

  it('says in which week the CSV starts when its first day is inside the period', () => {
    draw({ composition: partial, muscleMassSince: '2025-11-05' });
    expect(screen.getByText('Tu CSV empieza la semana del 3 nov 2025: antes no hay masa muscular.')).toBeInTheDocument();
  });

  it.each([
    ['older than the period, whatever its empty weeks', '2025-06-02'],
    ['in the first week of the chart, with none before it', '2025-10-22'],
    ['after the period', '2026-01-19'],
    ['none', null],
  ])('does not say where the CSV starts with a first day %s', (_, muscleMassSince) => {
    draw({ composition: partial, muscleMassSince });
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('a mass without a value in the period says only "Sin datos": its latest week is older', () => {
    const { muscleMass } = makeBody({ muscleMass: Array<null>(13).fill(null) }).composition;
    const older = { value: 38.1, weekStart: '2025-10-13', lowConfidence: false };
    draw({ composition: { ...composition, muscleMass: { ...muscleMass, latest: older } } });
    expect(headline('Masa muscular')).toHaveTextContent(/^Masa muscularSin datos$/);
  });

  it('does not say the stages are below when the muscle chart is not drawn', () => {
    const { muscleMass } = makeBody({ muscleMass: Array<null>(13).fill(null) }).composition;
    draw({ composition: { ...composition, muscleMass }, stages: [{ id: 'a', name: 'Etapa A', kind: 'other', startsOn: '2025-09-01', endsOn: null }] });
    expect(screen.queryByText(/tus etapas/)).not.toBeInTheDocument();
  });

  it('before any upload shows only the invitation, with a link that keeps the period', () => {
    const { container } = draw({ uploaded: false }, '/cuerpo?periodo=30d');
    expect(screen.getByText('Aquí verás si lo que baja es grasa o músculo, semana a semana.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sube tu CSV de la báscula en Ajustes' })).toHaveAttribute('href', '/ajustes?periodo=30d');
    expect(screen.getByRole('heading', { level: 2, name: 'Composición' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent(/kg (menos|más)|Ahora|La masa grasa sale/);
  });

  it('with "Comparar" adds before, now and change of both', () => {
    draw({ comparisonKind: 'average', composition: withComparison(compared(17.6, 16.2), compared(38.2, 38.8)) });
    expect(rows()).toEqual(['Masa grasa17.6 kg16.2 kg−1.4 kg', 'Masa muscular38.2 kg38.8 kg+0.6 kg']);
    expect(screen.queryByText(/sin datos para comparar/i)).not.toBeInTheDocument();
  });

  it('with "Comparar" says which mass has no comparison', () => {
    draw({ comparisonKind: 'average', composition: withComparison(compared(17.6, 16.2), notCompared) });
    expect(rows()).toHaveLength(1);
    expect(screen.getByText('Masa muscular: sin datos para comparar.')).toBeInTheDocument();
  });

  it('with "Comparar" and only muscle mass compared, says fat mass has none', () => {
    draw({ comparisonKind: 'average', composition: withComparison(notCompared, compared(38.2, 38.8)) });
    expect(rows()).toHaveLength(1);
    expect(screen.getByText('Masa grasa: sin datos para comparar.')).toBeInTheDocument();
  });

  it('with "Comparar" and neither compared says it once', () => {
    draw({ comparisonKind: 'average', composition: withComparison(notCompared, notCompared) });
    expect(screen.getByText('Sin datos para comparar')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/: sin datos para comparar/)).not.toBeInTheDocument();
  });

  describe('by days', () => {
    it('says the days between the first and the last one', () => {
      draw({ byDays: true, composition: withChange({ delta: -1.1, weeks: 4, days: 29 }, { delta: 0.7, weeks: 0, days: 1 }) });
      expect(headline('Masa grasa')).toHaveTextContent('Masa grasa1.1 kg menosEn 29 díasAhora 16.1 kg');
      expect(headline('Masa muscular')).toHaveTextContent('Masa muscular0.7 kg másEn 1 díaAhora 38.9 kg');
    });

    it('says the day the CSV starts, and not on the first one of the chart', () => {
      const { composition: days } = makeBodyByDays({ muscleMass: [...Array<null>(5).fill(null), ...fallingDays(25)] });
      const { unmount } = draw({ byDays: true, composition: days, asOf: '2026-12-26', muscleMassSince: '2026-12-02' });
      expect(screen.getByText('Tu CSV empieza el 2 dic: antes no hay masa muscular.')).toBeInTheDocument();
      unmount();
      draw({ byDays: true, composition: days, asOf: '2026-12-26', muscleMassSince: '2026-11-27' });
      expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
    });

    it('its table is of averages, and its invitation names no week', () => {
      const { unmount } = draw({ byDays: true, comparisonKind: 'average', composition: withComparison(compared(17.6, 16.2), compared(38.2, 38.8)) });
      expect(screen.getByRole('columnheader', { name: 'Promedio' })).toBeInTheDocument();
      expect(screen.queryByText('Por semana')).not.toBeInTheDocument();
      unmount();
      draw({ byDays: true, uploaded: false });
      expect(screen.getByText('Aquí verás si lo que baja es grasa o músculo.')).toBeInTheDocument();
    });
  });

  describe('first week against last', () => {
    const week = (from: string, to: string) => ({ from, to });
    const fat = { ...compared(17.2, 16.1), beforeRange: week('2025-10-20', '2025-10-26'), nowRange: week('2026-01-12', '2026-01-18') };

    it('says the weeks in the head when both masses use them', () => {
      draw({ comparisonKind: 'first_last', composition: withComparison(fat, { ...fat, ...compared(38.2, 38.9), beforeRange: fat.beforeRange, nowRange: fat.nowRange }) });
      expect(screen.getByRole('columnheader', { name: /Antes/ })).toHaveTextContent('20 al 26 oct 2025');
    });

    it('says them under each mass when they differ', () => {
      const muscle = { ...compared(38.6, 38.9), beforeRange: week('2025-12-15', '2025-12-21'), nowRange: fat.nowRange };
      draw({ comparisonKind: 'first_last', composition: withComparison(fat, muscle) });
      expect(screen.getByRole('columnheader', { name: /Antes/ })).toHaveTextContent(/^Antes$/);
      expect(screen.getByRole('rowheader', { name: /Masa muscular/ })).toHaveTextContent('15 al 21 dic 2025 contra 12 al 18 ene');
      expect(screen.getByRole('rowheader', { name: /Masa grasa/ })).toHaveTextContent('20 al 26 oct 2025 contra 12 al 18 ene');
    });
  });
});
