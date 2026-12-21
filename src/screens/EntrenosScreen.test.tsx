import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Training } from '@/api/training';
import { mockRoutes } from '../test/mock-fetch';
import { emptyTraining, makeTraining, noMonths } from '../test/training';
import { mockWideScreen } from '../test/wide-screen';
import { hevyRow, makePage } from '../test/workouts';
import { EntrenosScreen } from './EntrenosScreen';

const open = () => render(<MemoryRouter><EntrenosScreen /></MemoryRouter>);
const ok = (body: unknown) => ({ status: 200, body });
async function show(training: Training, page = makePage([hevyRow('A')])) {
  const fetchMock = mockRoutes({ '/training': ok(training), '/workouts': ok(page) });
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
    for (const url of ['/training', '/workouts']) {
      expect(fetchMock).toHaveBeenCalledWith(url, expect.objectContaining({ credentials: 'include' }));
    }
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
    mockRoutes({ '/training': ok(emptyTraining), '/workouts': ok(makePage([])) });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes');
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('with only a session of today shows it, because months and muscles end yesterday', async () => {
    await show(emptyTraining);
    expect(within(card('Sesiones')).getByText('Sesión A')).toBeInTheDocument();
    expect(screen.queryByText('Aún no hay datos')).not.toBeInTheDocument();
  });

  it('"Ver más" adds the next page after the first one', async () => {
    const training = ok(makeTraining());
    mockRoutes({
      '/training': training,
      '/workouts': ok(makePage([hevyRow('A')], 'A')),
      '/workouts?after=A': ok(makePage([hevyRow('B')], 'B')),
      '/workouts?after=B': ok(makePage([hevyRow('C')])),
    });
    open();
    for (const name of ['Sesión B', 'Sesión C']) {
      await userEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
      expect(await screen.findByText(name)).toBeInTheDocument();
    }
    expect(within(card('Sesiones')).getAllByRole('listitem')).toHaveLength(3);
  });

  it('while it loads says so, under the title', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Entrenos' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tus entrenos…');
  });

  it.each(['/training', '/workouts'])('if %s fails offers to try again', async (url) => {
    const answers = { '/training': ok(makeTraining()), '/workouts': ok(makePage([])) };
    mockRoutes({ ...answers, [url]: [{ status: 500, body: { error: 'INTERNAL' } }, answers[url as keyof typeof answers]] });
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
