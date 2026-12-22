import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Home } from '@/api/home';
import { alertHome, emptyHome, makeHome } from '../test/home';
import { mockFetch } from '../test/mock-fetch';
import { InicioScreen } from './InicioScreen';

const open = () => render(<MemoryRouter><InicioScreen /></MemoryRouter>);
async function show(home: Home) {
  mockFetch({ status: 200, body: home });
  open();
  await screen.findByText(home.summary);
}
const rows = () => within(screen.getByRole('list', { name: 'Indicadores' })).getAllByRole('listitem');
/** The row of that indicator. */
const row = (name: string) => rows().find((item) => within(item).queryByText(name));
const weight = (changes: Partial<Home['indicators']['weight']>) =>
  makeHome({ indicators: { weight: { ...makeHome().indicators.weight, ...changes } } });

describe('InicioScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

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

  it('shows the five indicators in words, sleep and steps first', async () => {
    await show(makeHome());
    expect(rows().map((item) => item.textContent)).toEqual([
      'SueñoPromedio de 14 días, meta 8 h6 h 48 min',
      'PasosPromedio de 30 días, meta 10,0009,000',
      'Grasa0.3 más en 4 semanas20.0 %',
      'Gasto diario120 más que los 30 días previos2,500 kcal',
      'Fuerza este mes12 el mes pasado6 sesiones',
    ]);
  });

  it('measures only sleep and steps against their goal', async () => {
    await show(makeHome());
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
    expect(screen.getByRole('progressbar', { name: 'Sueño contra la meta' })).toHaveAttribute('aria-valuetext', '85 % de la meta');
    expect(screen.getByRole('progressbar', { name: 'Pasos contra la meta' })).toHaveAttribute('aria-valuetext', '90 % de la meta');
  });

  it('says when an indicator has no history to compare with', async () => {
    const { bodyFat, energy, strength } = makeHome().indicators;
    const { comparison } = emptyHome.indicators.energy;
    await show(makeHome({ indicators: {
      bodyFat: { ...bodyFat, comparison }, energy: { ...energy, comparison }, strength: { ...strength, comparison },
    } }));
    for (const name of ['Grasa', 'Gasto diario', 'Fuerza este mes']) expect(row(name)).toHaveTextContent('Sin datos para comparar');
  });

  it('says from when an old body fat is', async () => {
    const { bodyFat } = makeHome().indicators;
    await show(makeHome({ indicators: { bodyFat: { ...bodyFat, asOf: '2025-12-10', stale: true } } }));
    expect(row('Grasa')).toHaveTextContent('Semana del 8 al 14 de diciembre');
  });

  it('shows zero sessions as a zero', async () => {
    const { strength } = makeHome().indicators;
    await show(makeHome({ indicators: { strength: { ...strength, value: 0 } } }));
    expect(row('Fuerza este mes')).toHaveTextContent('0 sesiones');
  });

  // On the 1st there is no complete day of the month yet: the API still counts the one that ended.
  it('on the 1st names the month that ended', async () => {
    await show(makeHome({ asOf: '2026-01-31' }));
    expect(row('Fuerza el mes pasado')).toHaveTextContent('12 el mes anterior');
  });

  it('without a limit links to Ajustes to set one', async () => {
    await show(makeHome({ weightLimitKg: null, marginToLimitKg: null }));
    expect(screen.getByRole('link', { name: 'Pon tu límite de peso' })).toHaveAttribute('href', '/ajustes');
  });

  it('with a limit does not ask for one', async () => {
    await show(makeHome());
    expect(screen.queryByRole('link', { name: 'Pon tu límite de peso' })).not.toBeInTheDocument();
  });

  it('draws the horizon', async () => {
    await show(makeHome());
    expect(screen.getByRole('img', { name: /^Horizonte: tu peso está 1.8 kg debajo/ })).toBeInTheDocument();
  });

  it('without a limit still draws the weight of the 12 weeks', async () => {
    await show(makeHome({ weightLimitKg: null, marginToLimitKg: null }));
    expect(screen.getByRole('img', { name: /^Horizonte\. Peso semanal/ })).toBeInTheDocument();
  });

  it('draws nothing about an alert until there is one', async () => {
    await show(makeHome({ weightAlert: null, marginToLimitKg: -0.4 }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar aviso' })).not.toBeInTheDocument();
  });

  it('puts the alert above everything, before the marks of the sources', async () => {
    await show({ ...alertHome, staleSources: [{ source: 'health', lastDataAt: null }] });
    const [alert, source] = screen.getAllByRole('status');
    expect(alert).toHaveTextContent('Tu promedio semanal lleva 3 semanas arriba de tu límite de 82 kg.');
    expect(source).toHaveTextContent('Salud no manda datos');
    expect(alert.parentElement?.firstElementChild).toBe(alert);
  });

  it('does not show a closed alert again that week, and the source mark stays', async () => {
    const home = { ...alertHome, staleSources: [{ source: 'health' as const, lastDataAt: null }] };
    mockFetch({ status: 200, body: home }, { status: 200, body: home });
    const { unmount } = open();
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByText(/arriba de tu límite de/)).not.toBeInTheDocument();
    expect(screen.getByText('Salud no manda datos')).toBeInTheDocument();
    unmount();
    open();
    await screen.findByText(home.summary);
    expect(screen.queryByText(/arriba de tu límite de/)).not.toBeInTheDocument();
    expect(screen.getByText('Salud no manda datos')).toBeInTheDocument();
  });

  it('after closing the alert moves the focus to the title of the screen, without scrolling', async () => {
    mockFetch({ status: 200, body: alertHome });
    open();
    const button = await screen.findByRole('button', { name: 'Cerrar aviso' });
    const title = screen.getByRole('heading', { level: 1, name: 'Inicio' });
    const focus = vi.spyOn(title, 'focus');
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(title).toHaveFocus();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('moves everything once until the page reloads, and only if motion is welcome', async () => {
    const moving = () => document.querySelectorAll('[class*="motion-safe:"]').length;
    mockFetch({ status: 200, body: makeHome() }, { status: 200, body: makeHome() });
    const { unmount } = open();
    await screen.findByTestId('headline');
    // The line and its light, its dot, the margin text and two meters.
    expect(moving()).toBe(5);
    unmount();
    open();
    await screen.findByTestId('headline');
    expect(moving()).toBe(0);
  });

  it('warns about each source that is behind', async () => {
    await show(makeHome({ staleSources: [{ source: 'health', lastDataAt: null }, { source: 'hevy', lastDataAt: null }] }));
    expect(screen.getByText('Salud no manda datos')).toBeInTheDocument();
    expect(screen.getByText('Hevy no se está sincronizando')).toBeInTheDocument();
  });

  it('without any data says so once and leads to Ajustes', async () => {
    mockFetch({ status: 200, body: emptyHome });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('without any data still warns about a source that is behind', async () => {
    mockFetch({ status: 200, body: { ...emptyHome, staleSources: [{ source: 'health', lastDataAt: null }] } });
    open();
    expect(await screen.findByText('Salud no manda datos')).toBeInTheDocument();
  });

  it('with only steps says what is missing, and never NaN or null', async () => {
    await show({ ...emptyHome, weightLimitKg: 82, indicators: { ...emptyHome.indicators, steps: makeHome().indicators.steps } });
    expect(screen.getAllByText('Sin datos')).toHaveLength(5);
    expect(row('Pasos')).toHaveTextContent('9,000');
    expect(document.body.textContent).not.toMatch(/NaN|null|undefined|Infinity/);
  });

  it('while loading says so', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu resumen…');
    expect(document.querySelector('[class*="animate-"]')).toBeNull();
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
