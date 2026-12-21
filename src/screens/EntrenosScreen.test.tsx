import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Training } from '@/api/training';
import { mockFetch } from '../test/mock-fetch';
import { emptyTraining, makeTraining, noMonths } from '../test/training';
import { mockWideScreen } from '../test/wide-screen';
import { EntrenosScreen } from './EntrenosScreen';

const open = () => render(<MemoryRouter><EntrenosScreen /></MemoryRouter>);
async function show(training: Training) {
  const fetchMock = mockFetch({ status: 200, body: training });
  const view = open();
  await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
  return { fetchMock, ...view };
}
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest<HTMLElement>('[data-slot=card]')!;

describe('EntrenosScreen', () => {
  beforeEach(() => {
    mockWideScreen(false);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks the API with the session cookie', async () => {
    const { fetchMock } = await show(makeTraining());
    expect(fetchMock).toHaveBeenCalledWith('/training', expect.objectContaining({ credentials: 'include' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Entrenos' })).toBeInTheDocument();
  });

  it('says the total of the current month as the API sends it', async () => {
    const training = makeTraining();
    training.months[5].total = 42;
    await show(training);
    expect(within(card('Entrenos por mes')).getByText('42 en enero')).toBeInTheDocument();
    expect(within(card('Entrenos por mes')).getByText('Las tres filas usan la misma escala.')).toBeInTheDocument();
  });

  it('without data in any month says so only in its card', async () => {
    await show(makeTraining({ counts: noMonths }));
    expect(within(card('Entrenos por mes')).getByText('Sin datos en estos 6 meses')).toBeInTheDocument();
    expect(within(card('Entrenos por mes')).queryByRole('img')).not.toBeInTheDocument();
    expect(within(card('Series por semana')).getAllByRole('progressbar')).toHaveLength(6);
  });

  it('without any data shows one message, with a link to Ajustes', async () => {
    mockFetch({ status: 200, body: emptyTraining });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes');
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('while it loads says so, under the title', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Entrenos' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tus entrenos…');
  });

  it('if it fails offers to try again', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL' } }, { status: 200, body: makeTraining() });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar tus entrenos');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  const moving = () =>
    ['Entrenos por mes', 'Series por semana'].map((name) => card(name).querySelector('[class*="motion-safe:"]') !== null);

  it('in one column moves only the first card', async () => {
    await show(makeTraining());
    expect(moving()).toEqual([true, false]);
  });

  it('side by side moves both, and nothing on coming back', async () => {
    mockWideScreen(true);
    const { unmount } = await show(makeTraining());
    expect(moving()).toEqual([true, true]);
    unmount();
    await show(makeTraining());
    expect(moving()).toEqual([false, false]);
  });
});
