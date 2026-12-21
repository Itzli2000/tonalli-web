import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Body } from '@/api/body';
import { emptyBody, makeBody, noWeeks } from '../test/body';
import { mockFetch } from '../test/mock-fetch';
import { mockWideScreen } from '../test/wide-screen';
import { CuerpoScreen } from './CuerpoScreen';

const open = () => render(<MemoryRouter><CuerpoScreen /></MemoryRouter>);
async function show(body: Body) {
  const fetchMock = mockFetch({ status: 200, body });
  open();
  await screen.findByRole('heading', { level: 2, name: 'Peso' });
  return fetchMock;
}
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest<HTMLElement>('[data-slot=card]')!;

describe('CuerpoScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the API with the session cookie', async () => {
    const fetchMock = await show(makeBody());
    expect(fetchMock).toHaveBeenCalledWith('/body', expect.objectContaining({ credentials: 'include' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
  });

  it('says the weight, its week and the average as the API sends them', async () => {
    await show(makeBody());
    expect(card('Peso')).toHaveTextContent('80.1 kg');
    expect(within(card('Peso')).getByText('Semana del 12 al 18 de enero')).toBeInTheDocument();
    expect(within(card('Peso')).getByText('Promedio de las 13 semanas: 80.9 kg.')).toBeInTheDocument();
  });

  it('without weigh-ins in the last week names the week of its figure', async () => {
    await show(makeBody({ weight: [...Array<null>(8).fill(null), 80.6, 80.5, 80.4, null, null] }));
    expect(card('Peso')).toHaveTextContent('80.4 kg');
    expect(within(card('Peso')).getByText('Semana del 29 de diciembre al 4 de enero')).toBeInTheDocument();
  });

  it('explains the usual range, and not the stages, which are not there yet', async () => {
    await show(makeBody());
    expect(within(card('Peso')).getByText('La franja es donde estuviste la mitad de las semanas.')).toBeInTheDocument();
    expect(screen.queryByText(/etapa/)).not.toBeInTheDocument();
  });

  it('without a usual range does not explain it', async () => {
    await show(makeBody({ usualRange: null }));
    expect(screen.queryByText(/franja|sueles/)).not.toBeInTheDocument();
  });

  it('explains the hollow dot only when there is one', async () => {
    await show(makeBody({ lowConfidence: [9] }));
    expect(within(card('Peso')).getByText('Semana con menos de 3 pesajes.')).toBeInTheDocument();
  });

  it('without weeks of few weigh-ins has no such note, nor one with the dates of a gap', async () => {
    await show(makeBody({ weight: [81, 81, null, null, ...Array<number>(9).fill(80.5)] }));
    expect(screen.queryByText(/menos de 3/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin pesajes del|Sin pesajes:/)).not.toBeInTheDocument();
  });

  it('without a limit links to Ajustes, and with one does not', async () => {
    await show(makeBody({ limitKg: null }));
    expect(screen.getByRole('link', { name: 'Pon tu límite de peso' })).toHaveAttribute('href', '/ajustes');
    document.body.replaceChildren();
    await show(makeBody());
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('a card without data says so, without a chart', async () => {
    await show(makeBody({ weight: noWeeks, usualRange: null }));
    expect(within(card('Peso')).getByText('Sin pesajes en estas 13 semanas')).toBeInTheDocument();
    expect(within(card('Peso')).queryByRole('img')).not.toBeInTheDocument();
    expect(card('Peso')).not.toHaveTextContent(/NaN|null|Promedio/);
    expect(within(card('Grasa')).getByRole('img')).toBeInTheDocument();
  });

  it('a metric without a complete week in the period says so in its card, without a chart', async () => {
    const body = makeBody();
    body.weight.series = null;
    await show(body);
    expect(within(card('Peso')).getByText('Aún no hay una semana completa en este periodo')).toBeInTheDocument();
    expect(within(card('Peso')).queryByRole('img')).not.toBeInTheDocument();
    expect(within(card('Grasa')).getByRole('img')).toBeInTheDocument();
  });

  it('says the body fat, its week and its average, without a limit or a usual range', async () => {
    await show(makeBody());
    const fat = within(card('Grasa'));
    expect(card('Grasa')).toHaveTextContent('20.1 %');
    expect(fat.getByText('Semana del 12 al 18 de enero')).toBeInTheDocument();
    expect(fat.getByText('Promedio de las 13 semanas: 20.5 %.')).toBeInTheDocument();
    expect(fat.queryByText(/ímite|franja|sueles/)).not.toBeInTheDocument();
  });

  it.each([
    [{ delta: -0.6, weeks: 12 }, '0.6 puntos menos que hace 12 semanas.'],
    [{ delta: 0.4, weeks: 1 }, '0.4 puntos más que hace 1 semana.'],
    [{ delta: 0, weeks: 7 }, 'Igual que hace 7 semanas.'],
  ])('compares the body fat in words', async (change, text) => {
    await show(makeBody({ change }));
    expect(within(card('Grasa')).getByText(text)).toBeInTheDocument();
  });

  it('with nothing to compare says nothing', async () => {
    await show(makeBody({ bodyFat: noWeeks.with(12, 20.1), change: null }));
    expect(within(card('Grasa')).getByRole('img')).toBeInTheDocument();
    expect(screen.queryByText(/que hace/)).not.toBeInTheDocument();
  });

  it('without body fat says so in its card only', async () => {
    await show(makeBody({ bodyFat: noWeeks, change: null }));
    expect(within(card('Grasa')).getByText('Sin mediciones en estas 13 semanas')).toBeInTheDocument();
    expect(within(card('Peso')).getByRole('img')).toBeInTheDocument();
  });

  it('without any data shows one message, with a link to Ajustes', async () => {
    mockFetch({ status: 200, body: emptyBody });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes');
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('while it loads says so, under the title and with the place of both cards', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu peso y tu grasa…');
    expect(screen.getByRole('status').querySelectorAll('[data-slot=card]')).toHaveLength(2);
  });

  it('if it fails offers to try again', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL' } }, { status: 200, body: makeBody() });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar tu peso y tu grasa');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Peso' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  const moving = () => ['Peso', 'Grasa'].map((name) => card(name).querySelectorAll('[class*="motion-safe:"]').length > 0);

  it('in one column moves only the first chart: the other is below the fold', async () => {
    await show(makeBody());
    expect(moving()).toEqual([true, false]);
  });

  it('side by side moves both, and nothing on coming back', async () => {
    mockWideScreen(true);
    mockFetch({ status: 200, body: makeBody() }, { status: 200, body: makeBody() });
    const { unmount } = open();
    await screen.findByRole('heading', { level: 2, name: 'Peso' });
    expect(moving()).toEqual([true, true]);
    unmount();
    open();
    await screen.findByRole('heading', { level: 2, name: 'Peso' });
    expect(moving()).toEqual([false, false]);
  });
});
