import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Body } from '@/api/body';
import { scaleLatest } from '../test/body';
import { ScaleLatestCard } from './ScaleLatestCard';

type Latest = NonNullable<Body['scaleLatest']>;
type Metric = Latest['metrics'][number];

const NOW = new Date('2026-01-21T18:00:00.000Z');
const NOTE = 'Cada cifra es tu primer pesaje antes de mediodía. El cambio es contra el pesaje más cercano a 30 días antes.';
const NOTHING_TO_COMPARE = 'Aún no hay un pesaje de hace unos 30 días para comparar.';

const show = (latest: Partial<Latest> = {}, address = '/cuerpo') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <ScaleLatestCard latest={{ ...scaleLatest, ...latest }} now={NOW} />
    </MemoryRouter>,
  );

/** The metrics of the fixture, some of them changed. */
const withMetrics = (changes: Partial<Record<Metric['key'], Partial<Metric>>>) =>
  scaleLatest.metrics.map((metric) => ({ ...metric, ...changes[metric.key] }));

const rows = () =>
  within(screen.getByRole('table', { name: 'Último análisis de tu báscula' }))
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent));

describe('ScaleLatestCard', () => {
  it('says the last weigh-in and how long ago it was uploaded', () => {
    show();
    expect(screen.getByRole('heading', { level: 2, name: 'Último análisis' })).toBeInTheDocument();
    expect(screen.getByText('Último pesaje: 17 ene · Subido hace 3 días')).toBeInTheDocument();
  });

  it('says the year of a weigh-in of another year', () => {
    show({ lastMeasuredAt: '2025-12-30T13:00:00.000Z' });
    expect(screen.getByText(/Último pesaje: 30 dic 2025 ·/)).toBeInTheDocument();
  });

  it('without the date of an upload says only the weigh-in', () => {
    show({ uploadedAt: null });
    expect(screen.getByText('Último pesaje: 17 ene')).toBeInTheDocument();
  });

  it('is a table with the 7 metrics in the order of the API, with value and change', () => {
    show();
    expect(rows()).toEqual([
      ['De tu báscula', '17 ene', 'Cambio desde el 18 dic 2025'],
      ['Grasa visceral', '8', '−1'],
      ['Agua corporal', '55.4 %', '+0.3 puntos'],
      ['Masa muscular', '38.9 kg', '+0.2 kg'],
      ['Masa ósea', '3.1 kg', 'Igual'],
      ['Proteína', '17.8 %', '+0.1 puntos'],
      ['Metabolismo basal', '1,710 kcal', '+5 kcal'],
      ['Edad metabólica', '33 años', '−1 año'],
    ]);
    expect(screen.getByText(NOTE)).toBeInTheDocument();
  });

  it('when every change is null there is no change column, and says there is no weigh-in to compare with', () => {
    show({ metrics: scaleLatest.metrics.map((metric) => ({ ...metric, change: null, previousDay: null })) });
    expect(rows()[0]).toEqual(['De tu báscula', '17 ene']);
    expect(rows()[1]).toEqual(['Grasa visceral', '8']);
    expect(screen.getByText(NOTHING_TO_COMPARE)).toBeInTheDocument();
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('a metric without a change among others says "Sin datos" in that cell', () => {
    show({ metrics: withMetrics({ bone_mass_kg: { change: null, previousDay: null } }) });
    expect(rows()[4]).toEqual(['Masa ósea', '3.1 kg', 'Sin datos']);
    expect(screen.getByText(NOTE)).toBeInTheDocument();
  });

  it('a metric without a value says "Sin datos" across its figures', () => {
    show({ metrics: withMetrics({ protein_pct: { value: null, day: null, change: null, previousDay: null } }) });
    expect(rows()[5]).toEqual(['Proteína', 'Sin datos']);
    expect(screen.getByRole('cell', { name: 'Sin datos' })).toHaveAttribute('colspan', '2');
  });

  it('a metric of other days than the head says them under its name', () => {
    show({
      metrics: withMetrics({
        visceral_fat: { day: '2026-01-10' },
        muscle_mass_kg: { previousDay: '2025-12-20' },
        bone_mass_kg: { day: '2026-01-15', previousDay: null, change: null },
      }),
    });
    // The head is of the latest day, not of the first row.
    expect(rows()[0]).toEqual(['De tu báscula', '17 ene', 'Cambio desde el 18 dic 2025']);
    expect(rows()[1][0]).toBe('Grasa visceralPesaje del 10 ene');
    expect(rows()[2][0]).toBe('Agua corporal');
    expect(rows()[3][0]).toBe('Masa muscularCambio desde el 20 dic 2025');
    expect(rows()[4][0]).toBe('Masa óseaPesaje del 15 ene');
  });

  it.each([
    [false, 0],
    [true, 1],
  ])('asks for a new CSV only when the API says it is behind (%s)', (behind, times) => {
    show({ behind, uploadedAt: '2025-01-01T12:00:00.000Z' }, '/cuerpo?periodo=30d');
    expect(screen.queryAllByText(/Pasaron más de 45 días\./)).toHaveLength(times);
    const links = screen.queryAllByRole('link', { name: 'Sube un CSV nuevo' });
    expect(links).toHaveLength(times);
    links.forEach((link) => expect(link).toHaveAttribute('href', '/ajustes?periodo=30d'));
  });
});
