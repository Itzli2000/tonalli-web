import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Home } from '@/api/home';
import { emptyHome, makeHome } from '../test/home';
import { mockFetch } from '../test/mock-fetch';
import { InicioScreen } from './InicioScreen';

const open = () => render(<MemoryRouter><InicioScreen /></MemoryRouter>);
async function show(home: Home) {
  mockFetch({ status: 200, body: home });
  open();
  await screen.findByText(home.summary);
}
/** The card with that heading. */
const card = (name: string) => within(screen.getByRole('region', { name }));
const weight = (changes: Partial<Home['indicators']['weight']>) =>
  makeHome({ indicators: { weight: { ...makeHome().indicators.weight, ...changes } } });

describe('InicioScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the API with the session cookie', async () => {
    const fetchMock = mockFetch({ status: 200, body: makeHome() });
    open();
    await screen.findByText('Bajaste 0.4 kg en cuatro semanas.');
    expect(fetchMock).toHaveBeenCalledWith('/home', expect.objectContaining({ credentials: 'include' }));
  });

  it('opens with the weight of this week and the summary', async () => {
    await show(makeHome());
    expect(screen.getByTestId('headline')).toHaveTextContent('80.2 kg');
    expect(screen.getByText('Peso promedio de esta semana, 0.4 kg menos que hace 4 semanas')).toBeInTheDocument();
  });

  it.each([
    ['last week', { asOf: '2026-01-11' }, 'Peso promedio de la semana pasada, 0.4 kg menos que 4 semanas antes'],
    ['an older week', { asOf: '2026-01-03', stale: true }, 'Última semana con pesajes: 29 de diciembre al 4 de enero'],
    ['no week to compare', { comparison: emptyHome.indicators.weight.comparison }, 'Peso promedio de esta semana. Sin datos para comparar'],
    [
      'no change',
      { comparison: { status: 'ok' as const, previous: 80.2, delta: 0, window: '4w' as const } },
      'Peso promedio de esta semana, igual que hace 4 semanas',
    ],
  ])('says which week the weight is from: %s', async (_, changes, text) => {
    await show(weight(changes));
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  // Monday: asOf is Sunday, so the last week with data is already "la semana pasada".
  it('on a Monday does not call last week "esta semana"', async () => {
    await show({ ...weight({ asOf: '2026-01-11' }), asOf: '2026-01-11' });
    expect(screen.getByText(/^Peso promedio de la semana pasada/)).toBeInTheDocument();
  });

  it('dims an old weight', async () => {
    await show(weight({ asOf: '2026-01-03', stale: true }));
    expect(screen.getByTestId('headline')).toHaveClass('text-muted-foreground');
  });

  it('shows the five indicators in words', async () => {
    await show(makeHome());
    expect(card('Grasa').getByText('20.0 %')).toBeInTheDocument();
    expect(card('Grasa').getByText('0.3 más en 4 semanas')).toBeInTheDocument();
    expect(card('Gasto diario').getByText('2,500 kcal')).toBeInTheDocument();
    expect(card('Gasto diario').getByText('120 más que los 30 días previos')).toBeInTheDocument();
    expect(card('Sueño').getByText('6 h 48 min')).toBeInTheDocument();
    expect(card('Sueño').getByText('Promedio de 14 días, meta 8 h')).toBeInTheDocument();
    expect(card('Sueño').getByRole('meter')).toHaveAttribute('aria-valuenow', '85');
    expect(card('Pasos').getByText('9,000')).toBeInTheDocument();
    expect(card('Pasos').getByText('Promedio de 30 días, meta 10,000')).toBeInTheDocument();
    expect(card('Fuerza este mes').getByText('6 sesiones')).toBeInTheDocument();
    expect(card('Fuerza este mes').getByText('12 el mes pasado')).toBeInTheDocument();
  });

  it('says from when an old body fat is', async () => {
    const { bodyFat } = makeHome().indicators;
    await show(makeHome({ indicators: { bodyFat: { ...bodyFat, asOf: '2025-12-10', stale: true } } }));
    expect(card('Grasa').getByText('Semana del 8 al 14 de diciembre')).toBeInTheDocument();
  });

  it('shows zero sessions as a zero', async () => {
    const { strength } = makeHome().indicators;
    await show(makeHome({ indicators: { strength: { ...strength, value: 0 } } }));
    expect(card('Fuerza este mes').getByText('0 sesiones')).toBeInTheDocument();
  });

  // On the 1st there is no complete day of the month yet: the API still counts the one that ended.
  it('on the 1st names the month that ended', async () => {
    await show(makeHome({ asOf: '2026-01-31' }));
    expect(card('Fuerza el mes pasado').getByText('12 el mes anterior')).toBeInTheDocument();
  });

  it('without a limit links to Ajustes to set one', async () => {
    await show(makeHome({ weightLimitKg: null, marginToLimitKg: null }));
    expect(screen.getByRole('link', { name: 'Pon tu límite de peso' })).toHaveAttribute('href', '/ajustes');
  });

  it('with a limit does not ask for one', async () => {
    await show(makeHome());
    expect(screen.queryByRole('link', { name: 'Pon tu límite de peso' })).not.toBeInTheDocument();
  });

  it('draws the horizon and the last 12 weeks', async () => {
    await show(makeHome());
    expect(screen.getByRole('img', { name: /^Horizonte: tu peso está 1.8 kg debajo/ })).toBeInTheDocument();
    expect(card('Peso, últimas 12 semanas').getByRole('img')).toBeInTheDocument();
  });

  it('without a limit draws no horizon', async () => {
    await show(makeHome({ weightLimitKg: null, marginToLimitKg: null }));
    expect(screen.queryByRole('img', { name: /^Horizonte/ })).not.toBeInTheDocument();
  });

  it('warns about each source that is behind', async () => {
    await show(makeHome({ staleSources: [{ source: 'health', lastDataAt: null }, { source: 'hevy', lastDataAt: null }] }));
    expect(screen.getByText('Salud no manda datos')).toBeInTheDocument();
    expect(screen.getByText('Hevy no se está sincronizando')).toBeInTheDocument();
  });

  it('without any data says so everywhere and never NaN or null', async () => {
    await show(emptyHome);
    expect(screen.getAllByText('Sin datos')).toHaveLength(6);
    expect(document.body.textContent).not.toMatch(/NaN|null|undefined/);
  });

  it('while loading says so', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu resumen…');
  });

  it('when it fails lets you try again', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL', message: '' } }, { status: 200, body: makeHome() });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar tu resumen');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByTestId('headline')).toHaveTextContent('80.2 kg');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
